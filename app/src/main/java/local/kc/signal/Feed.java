package local.kc.signal;
import org.json.*;
import java.io.*;
import java.net.*;
import java.util.*;
import java.text.*;
import java.time.*;
import java.nio.charset.StandardCharsets;
import javax.xml.parsers.SAXParserFactory;
import org.xml.sax.*;
import org.xml.sax.helpers.DefaultHandler;
import javax.net.ssl.HttpsURLConnection;

// Shared by the Android collector and the desktop source audit.
public final class Feed {
    public static final long DAY=86400000L;
    public static String read(InputStream stream,int limit)throws IOException{
        try(InputStream in=stream;ByteArrayOutputStream out=new ByteArrayOutputStream()){
            int k;byte[] b=new byte[16384];
            while((k=in.read(b))!=-1){
                if(Thread.currentThread().isInterrupted()||out.size()+k>limit)throw new IOException("Input limit");
                out.write(b,0,k);
            }
            return new String(out.toByteArray(),StandardCharsets.UTF_8);
        }
    }
    public static String endpoint(JSONObject feed,long stamp)throws Exception{
        String url=feed.getString("url");
        LocalDate day=Instant.ofEpochMilli(stamp).atZone(ZoneId.of("America/Chicago")).toLocalDate();
        if(feed.has("window")){
            JSONArray window=feed.getJSONArray("window");
            return url.replace("when%3A10d","after%3A"+day.minusDays(window.getInt(1))+"%20before%3A"+day.minusDays(window.getInt(0)-1));
        }
        if(feed.has("day")){
            String d=day.minusDays(feed.getInt("day")).toString().replace("-","/");
            return url.replace("DATE_PATH",d);
        }
        return url;
    }
    public static String fetch(String url)throws Exception{
        HttpsURLConnection c=(HttpsURLConnection) URI.create(url).toURL().openConnection();
        try{
            c.setConnectTimeout(11000);c.setReadTimeout(16500);
            c.setRequestProperty("User-Agent","CivicLede/1.6 (personal Android RSS reader)");
            if(c.getResponseCode()!=200) throw new IOException("HTTP "+c.getResponseCode());
            return read(c.getInputStream(),3500000);
        }finally{c.disconnect();}
    }
    static long date(String s){
        try{return OffsetDateTime.parse(s).toInstant().toEpochMilli();}catch(Exception ignored){}
        s=s.replaceFirst("^\\w+,\\s*","");
        for(String format:new String[]{"d MMM yyyy HH:mm:ss z","d MMM yyyy HH:mm z","d MMM yyyy HH:mm:ss Z"}){
            try{return new SimpleDateFormat(format,Locale.US).parse(s).getTime();}catch(Exception ignored){}
        }
        return 0;
    }
    static String clean(String t){
        return t.replaceAll("<[^>]*>"," ").replace("&amp;","&").replace("&#8217;","’").replace("&#8216;","‘")
            .replace("&#8220;","“").replace("&#8221;","”").replace("&quot;","\"").replace("&#039;","'").replace("&nbsp;"," ").replaceAll("\\s+"," ").trim();
    }
    public static String key(String title,String source){
        return (source+"|"+title).toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}|]+"," ").trim();
    }
    public static JSONArray parse(String xml,JSONObject feed,int index)throws Exception{
        if(xml.replaceAll("(?s)<!\\[CDATA\\[.*?\\]\\]>","").toUpperCase(Locale.ROOT).contains("<!DOCTYPE"))throw new IOException("DTD rejected");
        JSONArray results=new JSONArray();
        String feedHost=URI.create(feed.optString("url","")).getHost();
        final boolean pictures=!"news.google.com".equalsIgnoreCase(feedHost);
        final boolean direct=!"news.google.com".equalsIgnoreCase(feedHost)&&!"www.youtube.com".equalsIgnoreCase(feedHost);
        SAXParserFactory f=SAXParserFactory.newInstance();
        f.setNamespaceAware(true);
        DefaultHandler h=new DefaultHandler(){
            public InputSource resolveEntity(String p,String s) throws SAXException {throw new SAXException("External entity");}
            Map<String,String> values=null;StringBuilder text=new StringBuilder(); String href="";
            FeedPhoto photo;
            boolean clipped=false;
            int bodyDepth=0;
            String bodyTag="";
            boolean field(String ns,String tag){
                return direct&&(tag.equals("description")||tag.equals("summary")||tag.equals("encoded")||
                  tag.equals("content")&&!ns.contains("search.yahoo.com")&&!ns.contains("mrss"));
            }
            public void startElement(String ns,String tag,String name,Attributes attrs){
                if(tag.equals("item")||tag.equals("entry")){values=new HashMap<>();href="";clipped=false;photo=new FeedPhoto();}
                if(bodyDepth>0){bodyDepth++;if(text.length()<ArticleText.MAX_XML)text.append(' ');return;}
                if(values!=null&&pictures)photo.field(ns,tag,attrs);
                if(values!=null&&field(ns,tag)){bodyDepth=1;bodyTag=tag;text.setLength(0);return;}
                if(values!=null&&tag.equals("link")&&attrs.getValue("href")!=null&&
                   (attrs.getValue("rel")==null||attrs.getValue("rel").equals("alternate")))href=attrs.getValue("href");
                text.setLength(0);
            }
            public void characters(char[] s,int off,int n){if(values==null)return;
                int room=(bodyDepth>0?ArticleText.MAX_XML:5000)-text.length();
                if(n>room&&bodyDepth>0)clipped=true;
                if(room>0)text.append(s,off,Math.min(room,n));}
            public void endElement(String ns,String tag,String name){
                if(values==null)return;
                if(bodyDepth>0){
                    if(--bodyDepth==0){
                        String value=text.toString().trim();
                        if(!value.isEmpty())values.put(bodyTag,value);
                    }
                    return;
                }
                if(tag.equals("title")||tag.equals("source")||tag.equals("link")||tag.equals("pubDate")||tag.equals("published")||tag.equals("updated")||tag.equals("date")){
                    String v=text.toString().trim();if(!v.isEmpty()&&!values.containsKey(tag))values.put(tag,v);
                }
                if(tag.equals("item")||tag.equals("entry")){
                    try{
                        String title=clean(values.getOrDefault("title",""));
                        String src=clean(values.getOrDefault("source",feed.optString("publisher",feed.optString("name"))));
                        if(title.endsWith(" - "+src))title=title.substring(0,title.length()-src.length()-3);
                        if(src.equals("KCTV"))src="KCTV5";
                        if(src.equals("KMBC"))src="KMBC 9";
                        if(src.startsWith("KSHB"))src="KSHB 41";
                        if(src.startsWith("FOX 4")||src.startsWith("FOX4"))src="FOX4 KC";
                        String url=href.isEmpty()?values.getOrDefault("link",""):href;
                        URI uri=new URI(url);
                        long time=date(values.getOrDefault("pubDate",values.getOrDefault("published",values.getOrDefault("date",values.getOrDefault("updated","")))));
                        if(!title.isEmpty()&&url.length()<3000&&"https".equals(uri.getScheme())&&uri.getHost()!=null&&uri.getRawUserInfo()==null&&results.length()<150){
                            JSONObject entry=new JSONObject().put("title",title.substring(0,Math.min(title.length(),420)))
                            .put("src",src.substring(0,Math.min(src.length(),95))).put("url",url).put("t",time)
                            .put("origin",feed.optBoolean("dynamic")?"Custom search":feed.optString("name")).put("f",index).put("local",feed.optBoolean("local")).put("es",feed.optBoolean("es")).put("sector",feed.optString("group").equals("Industry"));
                            if(direct)ArticleText.attach(entry,values.getOrDefault("encoded",values.get("content")),
                                values.getOrDefault("description",values.get("summary")),clipped);
                            if(pictures){
                                String image=photo.best(values);
                                if(image!=null)entry.put("photo",image);
                            }
                            results.put(entry);
                        }
                    }catch(Exception ignored){}finally{values=null;}
                }
            }
        };
        f.newSAXParser().parse(new InputSource(new StringReader(xml)),h);
        return results;
    }
    // Union exact links and same-outlet headlines. Preserve provenance and earlier sightings.
    static class Pool {
        final HashMap<String,JSONObject> byUrl=new HashMap<>(), byTitle=new HashMap<>();
        final List<JSONObject> items=new ArrayList<>();
        final List<JSONObject> fresh=new ArrayList<>();
        final long now;
        Pool(long stamp){now=stamp;}
        void merge(JSONArray rows,boolean existing)throws Exception{
            for(int j=0;j<rows.length();j++){
                JSONObject r=rows.getJSONObject(j);
                long t=r.optLong("t");
                if(existing)ArticleText.retain(r,Integer.MAX_VALUE,now);
                if(t>now+DAY){r.put("t",0);t=0;}
                if((t>0?t:r.optLong("first",now))<now-30*DAY)continue;
                String url=r.getString("url"),k=key(r.getString("title"),r.getString("src"));
                JSONObject prev=byUrl.get(url);if(prev==null)prev=byTitle.get(k);
                if(prev!=null){
                    if(!existing){
                        prev.put("seen",now);
                        boolean sameUrl=url.equals(prev.optString("url"))||url.equals(prev.optString("direct"));
                        boolean changed=sameUrl&&!key(prev.optString("title"),"").equals(key(r.optString("title"),""));
                        if(changed&&prev.optLong("copyAt")!=now){
                            ArticleText.discard(prev);prev.remove("pageChecked");
                        }
                        if(changed&&!r.has("photo"))prev.remove("photo");
                        if(r.has("photo"))prev.put("photo",r.getString("photo"));
                        ArticleText.enrich(prev,r,now);
                        // Preserve the original ID for saved links, but prefer a publisher URL when available.
                        if(prev.optString("url").startsWith("https://news.google.com/")&&!url.startsWith("https://news.google.com/"))
                            prev.put("direct",url);
                        if(r.optBoolean("es"))prev.put("es",true);
                        if(url.equals(prev.optString("direct"))||url.equals(prev.optString("url"))&&prev.optLong("seenBefore",0)!=now){
                            prev.put("title",r.getString("title")).put("seenBefore",now);
                        }
                        if(prev.optLong("t")==0&&t>0)prev.put("t",t);
                    }
                    byUrl.put(url,prev);byTitle.put(k,prev);continue;
                }
                if(!existing){ArticleText.enrich(r,r,now);r.put("first",now).put("seen",now);fresh.add(r);}
                byUrl.put(url,r);if(r.has("direct"))byUrl.put(r.optString("direct"),r);byTitle.put(k,r);items.add(r);
            }
        }
        JSONArray sorted(){
            items.sort((a,b)->Long.compare(b.optLong("t")>0?b.optLong("t"):b.optLong("first"),a.optLong("t")>0?a.optLong("t"):a.optLong("first")));
            int budget=ArticleText.BUDGET;
            JSONArray out=new JSONArray();for(JSONObject r:items){
                if(out.length()==6500)break;
                budget=ArticleText.retain(r,budget,now);out.put(r);
            }return out;
        }
    }
    static boolean hit(String title,JSONArray words){
        String t=" "+key(title,"").substring(1).trim()+" ";
        for(int i=0;i<words.length();i++){
            String term=key(words.optString(i),"").substring(1).trim();
            if(!term.isEmpty()&&t.contains(" "+term+" "))return true;
        }
        return false;
    }
}
