package local.kc.signal;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.os.*;
import android.util.AtomicFile;
import org.json.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

final class Collector {
    static final AtomicBoolean busy=new AtomicBoolean();
    static final String DONE="local.kc.signal.UPDATED";
    static final int JOB=77102;
    static volatile int progress=0,total=0;
    static volatile String error="";
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("civic1",0);}
    static AtomicFile file(Context c){return new AtomicFile(new File(c.getFilesDir(),"coverage.json"));}
    static synchronized String load(Context c){
        try{return Feed.read(file(c).openRead(),40000000);}catch(FileNotFoundException e){return "{}";}catch(Exception e){throw new IllegalStateException(e);}
    }
    static synchronized void write(Context c,JSONObject obj)throws Exception{
        byte[] bytes=obj.toString().getBytes(StandardCharsets.UTF_8);
        if(bytes.length>39000000)throw new IOException("Cache limit");
        AtomicFile a=file(c);FileOutputStream out=a.startWrite();
        try{out.write(bytes);a.finishWrite(out);}catch(Exception e){a.failWrite(out);throw e;}
    }
    static int schedule(Context c,int hours){
        JobScheduler s=c.getSystemService(JobScheduler.class);
        if(hours<=0){s.cancel(JOB);return 0;}
        JobInfo j=new JobInfo.Builder(JOB,new ComponentName(c,CheckJob.class))
          .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true)
          .setPeriodic(hours*3600000L).build();
        return s.schedule(j)==JobScheduler.RESULT_SUCCESS?hours:0;
    }
    static void post(Context c,String title,String text,int id){
        try{
            NotificationManager n=c.getSystemService(NotificationManager.class);
            if(!n.areNotificationsEnabled())return;
            String ch=id!=2?"watch":"brief";
            n.createNotificationChannel(new NotificationChannel(ch,id!=2?"Watchlist matches":"Morning briefing",NotificationManager.IMPORTANCE_DEFAULT));
            Intent i=new Intent(c,Main.class).putExtra("tab",id!=2?"watch":"brief").addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
            Notification note=new Notification.Builder(c,ch).setSmallIcon(c.getResources().getIdentifier("alert","drawable",c.getPackageName()))
              .setContentTitle(title).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text))
              .setContentIntent(PendingIntent.getActivity(c,id,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT))
              .setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).build();
            n.notify(id,note);
        }catch(Exception ignored){}
    }
    static void notifyChanges(Context c,Feed.Pool pool,JSONObject old,boolean scheduled){
        SharedPreferences p=prefs(c);
        if(p.getInt("hours",0)==0||old.optLong("time")==0)return;
        try{
            JSONObject rules=new JSONObject(p.getString("rules","{}"));
            JSONArray watches=rules.optJSONArray("watch");int matches=0;String lead="";
            if(scheduled)for(JSONObject item:pool.fresh){
                long t=item.optLong("t");
                if(t>pool.now-2*Feed.DAY && WatchRules.matches(watches,item,"soon")){
                    matches++; if(lead.isEmpty()) lead=item.optString("src")+" · "+item.optString("title");
                }
            }
            Calendar cal=Calendar.getInstance();int hour=cal.get(Calendar.HOUR_OF_DAY);
            int day=cal.get(Calendar.YEAR)*1000+cal.get(Calendar.DAY_OF_YEAR);
            if(matches>0&&scheduled)post(c,matches==1?"New watchlist match":matches+" new watchlist matches",lead,1);
            if(scheduled&&hour>=7&&hour<14&&p.getInt("digestDay",0)!=day){
                int count=0; String headline="";
                for(JSONObject item:pool.items)if(item.optLong("first")>p.getLong("digestAt",pool.now-Feed.DAY)
                      &&item.optLong("t")>pool.now-2*Feed.DAY&&WatchRules.matches(watches,item,"digest")){
                    count++;if(headline.isEmpty())headline=item.optString("title");
                }
                if(count>0)post(c,"Watchlist digest · "+count,headline,3);
                p.edit().putInt("digestDay",day).putLong("digestAt",pool.now).apply();
            }
            if(scheduled&&rules.optBoolean("brief")&&hour>=7&&hour<14&&p.getInt("day",0)!=day){
                int count=0;for(JSONObject item:pool.items)if(item.optLong("t")>=pool.now-Feed.DAY)count++;
                post(c,"CivicLede • Morning briefing",count+" headlines in the past 24 hours. Open your Kansas City briefing.",2);
                p.edit().putInt("day",day).apply();
            }
        }catch(Exception ignored){}
    }
    static class Batch {
        JSONArray rows=new JSONArray();String issue="";
        Batch(JSONObject source,long stamp){
            try{rows=Feed.parse(Feed.fetch(Feed.endpoint(source,stamp)),source,source.getInt("index"));
                if(rows.length()==0)issue="No usable headlines";
            }catch(Exception e){issue=e instanceof java.net.SocketTimeoutException?"Timeout":e instanceof IOException&&String.valueOf(e.getMessage()).startsWith("HTTP ")?e.getMessage():"Could not read feed";}
        }
    }
    static void collect(Context c,boolean scheduled)throws Exception{
        long stamp=System.currentTimeMillis();
        JSONObject old=new JSONObject(load(c));JSONArray previous=old.optInt("format")==16?old.optJSONArray("log"):null;
        JSONArray feeds=new JSONArray(Feed.read(c.getAssets().open("feeds.json"),500000));
        WatchRules.extend(new JSONObject(prefs(c).getString("rules","{}")).optJSONArray("watch"),feeds);
        Feed.Pool pool=new Feed.Pool(stamp);
        if(old.has("rows"))pool.merge(old.getJSONArray("rows"),true);
        JSONArray log=new JSONArray();
        ExecutorService ex=Executors.newFixedThreadPool(5);
        List<Future<Batch>> tasks=new ArrayList<>(Collections.nCopies(feeds.length(),null));
        int ok=0;
        try{
            total=feeds.length();
            // Queue direct station feeds before the slower search and archive checks.
            List<Integer> order=new ArrayList<>();
            for(int i=0;i<total;i++)order.add(i);
            order.sort(Comparator.comparingInt(i->feeds.optJSONObject(i).optBoolean("primary")?0:1));
            for(int i:order){
                final JSONObject source=feeds.getJSONObject(i).put("index",i);
                JSONObject last=previous==null?null:previous.optJSONObject(i);
                // Use the broad first check to fill history, then refresh older searches less often.
                boolean history=source.optInt("day",0)>=2||source.has("window")&&source.getJSONArray("window").getInt(0)>0||source.optString("name").contains("• page ");
                boolean bulky=i==22||i==23||i==31||i==32;
                long ttl=history?20*3600000L:bulky&&scheduled?6*3600000L:scheduled&&i>10&&i!=24&&i!=25&&i!=38?3*3600000L:0;
                if(source.optBoolean("primary")&&!history)ttl=0;
                if(!source.optBoolean("dynamic")&&last!=null&&last.optInt("count")>0&&stamp-last.optLong("last")<ttl)continue;
                else tasks.set(i,ex.submit(()->new Batch(source,stamp)));
            }
            long deadline=SystemClock.elapsedRealtime()+112000;
            for(int i=0;i<total;i++){
                if(tasks.get(i)==null){
                    JSONObject prior=previous.getJSONObject(i);prior.put("cached",true);log.put(prior);
                    progress=i+1;continue;
                }
                Batch b=null;
                try{b=tasks.get(i).get(Math.max(1,deadline-SystemClock.elapsedRealtime()),TimeUnit.MILLISECONDS);tasks.set(i,null);}
                catch(ExecutionException|TimeoutException ignored){}
                JSONObject prev=previous==null?null:previous.optJSONObject(i);
                long latest=0;int count=0;int recent=0;
                if(b!=null){
                    count=b.rows.length();
                    for(int j=0;j<count;j++){
                        long t=b.rows.getJSONObject(j).optLong("t");
                        if(t<=stamp+Feed.DAY)latest=Math.max(latest,t);
                        if(t>=stamp-10*Feed.DAY&&t<=stamp+Feed.DAY)recent++;
                    }
                    pool.merge(b.rows,false);
                }
                JSONObject feed=feeds.getJSONObject(i);if(feed.optBoolean("dynamic"))prev=null;
                if(count>0)ok++;
                log.put(new JSONObject().put("name",feed.getString("name")).put("group",feed.getString("group")).put("home",feed.optString("home"))
                   .put("route",feed.optString("url").contains("news.google.com")?"Google News":feed.optString("url").contains("youtube.com")?"YouTube":"RSS")
                   .put("count",count).put("recent",recent).put("latest",latest)
                   .put("last",count>0?stamp:prev==null?0:prev.optLong("last"))
                   .put("issue",b==null?"Timeout":b.issue));
                progress=i+1;
            }
            if(Thread.currentThread().isInterrupted())return;
            if(ok>0&&SystemClock.elapsedRealtime()+15000<deadline)ArticleText.checkPages(pool.items,stamp);
            if(Thread.currentThread().isInterrupted())return;
            JSONObject data=new JSONObject().put("format",16).put("rows",pool.sorted()).put("log",log).put("checked",stamp)
              .put("time",ok>0?stamp:old.optLong("time")).put("newCount",pool.fresh.size());
            write(c,data);
            if(ok>0)notifyChanges(c,pool,old,scheduled);
        }finally{ex.shutdownNow();}
    }
    static Thread start(Context c,boolean scheduled,Runnable done){
        if(!busy.compareAndSet(false,true))return null;
        Context app=c.getApplicationContext();progress=total=0;error="";
        Thread t=new Thread(()->{
            try{collect(app,scheduled);}catch(Exception e){error="Refresh stopped. Your last results are still available.";}
            finally{
                busy.set(false);
                app.sendBroadcast(new Intent(DONE).setPackage(app.getPackageName()));
                if(done!=null)new Handler(Looper.getMainLooper()).post(done);
            }
        });
        t.start();return t;
    }
}
