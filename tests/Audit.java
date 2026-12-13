package local.kc.signal;
import org.json.*;
import java.io.*;
import java.nio.file.*;
import java.time.*;

public final class Audit {
 public static void main(String[] args)throws Exception{
    JSONArray feeds=new JSONArray(Feed.read(new FileInputStream(args[0]),500000));
    long now=args.length>2?Instant.parse(args[2]).toEpochMilli():System.currentTimeMillis();
    Feed.Pool pool=new Feed.Pool(now);
    JSONArray log=new JSONArray();int raw=0,ok=0,fresh=0;
    System.out.println("route,method,parsed,within_10_days,newest_utc,status");
    for(int i=0;i<feeds.length();i++){
        JSONObject f=feeds.getJSONObject(i);String name=f.getString("name");JSONArray rows=new JSONArray();
        String status="";File file=new File(args[1],i+".xml");
        try{
            String xml=args.length>3?Feed.fetch(Feed.endpoint(f,now)):Feed.read(new FileInputStream(file),3500000);
            rows=Feed.parse(xml,f,i);if(rows.length()==0)status="Empty";
        }catch(Exception e){status="Unavailable";}
        int count=rows.length(),n=0;
        long latest=0;
        for(int j=0;j<count;j++){
            long t=rows.getJSONObject(j).optLong("t");if(t>=now-10*Feed.DAY&&t<=now+Feed.DAY)n++;
            latest=Math.max(t,latest);
        }
        raw+=count;if(count>0)ok++;if(n>0)fresh++;
        pool.merge(rows,false);
        String via=f.getString("url").contains("google.com")?"Google News":f.getString("url").contains("youtube.com")?"YouTube":"RSS";
        System.out.println(name+","+via+","+count+","+n+","+(latest>0?Instant.ofEpochMilli(latest):"")+","+(status.isEmpty()?(n==0?"Stale":"Items"):status));
        log.put(new JSONObject().put("name",name).put("group",f.getString("group")).put("home",f.getString("home")).put("route",via).put("count",count).put("recent",n).put("latest",latest).put("issue",status).put("last",count>0?now:0));
    }
    JSONArray merged=pool.sorted();
    Feed.Pool again=new Feed.Pool(now);
    again.merge(merged,true);again.merge(merged,false);
    if(!again.fresh.isEmpty()||again.items.size()!=merged.length())throw new Error("Replay duplicates");
    if(Feed.hit("Route to Wyandotte St",new JSONArray("[\"Wyandotte County\"]"))||!Feed.hit("Water MAIN break in KCK",new JSONArray("[\"water main\"]")))throw new Error("Alert matching");
    if(Feed.parse("<rss><item><title>x</title><link>javascript:alert()</link></item></rss>",feeds.getJSONObject(0),0).length()!=0)throw new Error("Unsafe link");
    System.err.println("Parsed "+raw+" / "+ok+" sources / "+fresh+" recent / "+merged.length()+" unique. Repeat import, URL and alert checks passed.");
    Files.write(Paths.get(args[1],"test.json"),new JSONObject().put("format",16).put("rows",merged).put("log",log).put("time",now).put("checked",now).put("newCount",merged.length()).toString().getBytes("UTF-8"));
 }
}
