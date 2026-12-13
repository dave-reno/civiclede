package local.kc.signal;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

/** Publisher text is plain data. Do not load publisher HTML into the WebView. */
final class ArticleText {
    static final int MAX_XML=180000, MAX_TEXT=32000, BUDGET=7000000;
    private static final Pattern BLOCK=Pattern.compile("(?is)<(script|style|head|aside|figure|footer|nav|iframe|form|noscript|svg|video|audio|button|table)\\b[^>]*>.*?</\\1\\s*>");
    private static final Pattern BREAK=Pattern.compile("(?i)</?(?:p|br|div|li|h[1-6]|blockquote|section|article)\\b[^>]*>");
    private static final Pattern TAG=Pattern.compile("<[^<>]{0,24000}>");
    private static final Pattern ENTITY=Pattern.compile("&#(x[0-9a-fA-F]{1,6}|[0-9]{1,7});");
    private static final Pattern SKIP=Pattern.compile("(?i)^(?:The post .*(?:appeared first on|first appeared on)|This (?:article|story) was (?:originally|reported on-air)|Share your story idea|(?:KSHB 41 )?reporter .{1,90} covers |Click here|Read more\\b|Watch (?:more|live)|More from |Related (?:articles|stories)|Subscribe\\b|Sign up\\b|Copyright\\b|All rights reserved|Follow us|Download (?:the|our)|Support our |Donate now|Leer m.s|Lee tambi.n|Suscr.bete|Comparte esta|La entrada .*apareci.|Publicidad\\b|Advertisement\\b|By [^.!?]{2,54}$|Por [^.!?]{2,54}$)");
    static String plain(String html) {
        if(html==null||html.isEmpty())return "";
        String s=BLOCK.matcher(html).replaceAll(" ");
        s=BREAK.matcher(s).replaceAll("\n");
        s=TAG.matcher(s).replaceAll(" ").replace("&amp;","&").replace("&nbsp;"," ").replace("&quot;","\"")
           .replace("&apos;","'").replace("&mdash;","—").replace("&ndash;","–").replace("&hellip;","…")
           .replace("&rsquo;","’").replace("&lsquo;","‘").replace("&ldquo;","“").replace("&rdquo;","”");
        Matcher m=ENTITY.matcher(s);StringBuffer tmp=new StringBuffer();
        while(m.find()){
            String n=m.group(1);int cp=n.startsWith("x")?Integer.parseInt(n.substring(1),16):Integer.parseInt(n);
            String v=cp>=32&&Character.isValidCodePoint(cp)&&!(cp>=0xd800&&cp<=0xdfff)?new String(Character.toChars(cp)):" ";
            m.appendReplacement(tmp,Matcher.quoteReplacement(v));
        }
        m.appendTail(tmp);
        Set<String> parts=new LinkedHashSet<>();
        for(String line:tmp.toString().replace('\u00a0',' ').split("\\n+")){
            String t=line.replaceAll("(?i)The post .{1,500}(?:appeared first on|first appeared on).*","").replaceAll("\\s+"," ").replaceAll(" +([,.?!])","$1").trim();
            if(t.isEmpty()||SKIP.matcher(t).find()||t.startsWith("http")||t.length()<9)continue;
            parts.add(t);
        }
        return String.join("\n",parts);
    }
    static int words(String s){return s.isEmpty()?0:s.split("\\s+").length;}
    private static String norm(String s){return Feed.key(s,"").substring(1).trim();}
    static JSONObject attach(JSONObject row,String raw,String desc,boolean clipped)throws JSONException{
        String body=plain(raw),summary=plain(desc),title=norm(row.optString("title"));
        String bs=norm(body),ss=norm(summary);
        if(ss.equals(title)||words(summary)<5)summary="";
        if(bs.equals(title)||words(body)<5)body="";
        boolean partial=clipped||body.endsWith("…")||body.endsWith("...")||body.endsWith("[…]")||body.endsWith("[...]");
        boolean genuine=words(body)>=45&&!bs.equals(ss)&&!ss.startsWith(bs)&&(!partial||words(body)>=100);
        String best=genuine?body:summary.length()>=body.length()?summary:body;
        if(best.isEmpty())return row;
        int cap=genuine?MAX_TEXT:3000;
        boolean truncated=best.length()>cap;
        if(truncated){
            int stop=best.lastIndexOf(' ',cap);
            best=best.substring(0,stop>cap-300?stop:cap);
            if(Character.isHighSurrogate(best.charAt(best.length()-1)))best=best.substring(0,best.length()-1);
        }
        row.put("copy",best).put("basis",genuine?(partial||truncated?"partial":"article"):"summary");
        return row;
    }
    static int quality(JSONObject row){
        switch(row.optString("basis")){
        case "page":case "article":return 3;
        case "partial":return 2;
        case "summary":return 1;
        default:return 0;
        }
    }
    static void enrich(JSONObject dest,JSONObject source,long now)throws JSONException{
        if(!source.has("copy"))return;
        if(quality(source)<quality(dest))return;
        if(quality(source)==quality(dest)&&dest.optLong("copyAt")==now&&dest.optString("copy").length()>source.optString("copy").length())return;
        dest.put("basis",source.optString("basis")).put("copy",source.optString("copy"))
            .put("copyAt",now).put("copyUrl",source.optString("url"));
    }
    static void discard(JSONObject row){
        for(String k:new String[]{"copy","basis","copyUrl","copyAt"})row.remove(k);
    }
    static int retain(JSONObject row,int budget,long now){
        if(!row.has("copy"))return budget;
        int n=row.optString("copy").getBytes(StandardCharsets.UTF_8).length;
        if(n>budget||now-row.optLong("copyAt")>10*Feed.DAY){discard(row);return budget;}
        return budget-n;
    }
    // Only direct URLs in supported story paths. Never fetch arbitrary links, redirects or login pages.
    static boolean eligible(String u){
        try{
            URI uri=URI.create(u);
            return "https".equals(uri.getScheme())&&"thebeaconnews.org".equals(uri.getRawAuthority())
                &&uri.getRawQuery()==null&&uri.getRawFragment()==null&&uri.getRawPath().matches("/stories/20[0-9]{2}/[01][0-9]/[0-3][0-9]/[a-zA-Z0-9_-]+/?");
        }catch(Exception e){return false;}
    }
    static String beacon(String html){
        if(Pattern.compile("(?i)isAccessibleForFree[\"']?\\s*:\\s*[\"']?false").matcher(html).find()||html.contains("paywall-container")||html.contains("subscribe-to-read"))return "";
        int start=html.indexOf("<div class=\"entry-content\">"),end=html.indexOf("</article>",Math.max(start,0));
        if(start<0||end<0)return "";
        Matcher m=Pattern.compile("(?is)<p\\s+class=\"wp-block-paragraph[^\"]*\"[^>]*>.*?</p>").matcher(html.substring(start,end));
        StringBuilder b=new StringBuilder();
        while(m.find()&&b.length()<MAX_XML)b.append(m.group()).append('\n');
        return b.toString();
    }
    static String get(String u,int limit)throws Exception{
        HttpsURLConnection c=(HttpsURLConnection)URI.create(u).toURL().openConnection();
        try{
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(3000);c.setReadTimeout(3600);
            c.setRequestProperty("User-Agent","CivicLede/1.6 (personal Android news reader)");
            if(c.getResponseCode()!=200||c.getHeaderField("X-Robots-Tag")!=null)return "";
            String type=c.getContentType();
            if(type==null||!type.toLowerCase(Locale.ROOT).startsWith(u.endsWith("robots.txt")?"text/plain":"text/html"))return "";
            return Feed.read(c.getInputStream(),limit);
        }finally{c.disconnect();}
    }
    static boolean allowed(String robots){
        if(!robots.toLowerCase(Locale.ROOT).contains("user-agent: *"))return false;
        for(String line:robots.toLowerCase(Locale.ROOT).split("\n")){
            String r=line.split("#",2)[0].trim();
            if(r.startsWith("disallow:")&&r.length()>9||r.startsWith("crawl-delay:")||r.contains("ai-input=no"))return false;
        }
        return true;
    }
    static void checkPages(List<JSONObject> rows,long now){
        int requests=0;
        try{
            for(JSONObject row:rows){
                String url=row.optString("direct",row.optString("url"));
                if(quality(row)>1||!eligible(url)||row.optLong("pageChecked")>now-Feed.DAY||row.optLong("seen")!=now)continue;
                if(requests==0&&!allowed(get("https://thebeaconnews.org/robots.txt",60000)))return;
                if(requests++>=2||Thread.currentThread().isInterrupted())return;
                row.put("pageChecked",now);
                String raw=beacon(get(url,1200000));
                JSONObject extra=attach(new JSONObject().put("title",row.optString("title")).put("url",url),raw,"",raw.length()>=MAX_XML);
                if(quality(extra)>=2){
                    if(quality(extra)==3)extra.put("basis","page");
                    enrich(row,extra,now);
                }
            }
        }catch(Exception ignored){/* Keep the feed version on network or parsing failures. */}
    }
}
