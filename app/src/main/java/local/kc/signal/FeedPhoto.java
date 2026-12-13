package local.kc.signal;

import java.net.URI;
import java.util.*;
import java.util.regex.*;
import org.xml.sax.Attributes;

/** Image metadata only. The collector never downloads photos during a feed refresh. */
final class FeedPhoto {
    static final Set<String> HOSTS=Collections.unmodifiableSet(new HashSet<>(Arrays.asList(
        "gray-kctv-prod.gtv-cdn.com","kubrick.htvapps.com","ewscripps.brightspotcdn.com",
        "fox4kc.com","thebeaconnews.org","telemundokc.com","www.thepitchkc.com",
        "wpcdn.us-east-1.vip.tn-cloud.net","d2yj79r0roqbdr.cloudfront.net",
        "northeastnews.net","kansasreflector.com","missouriindependent.com","wyandotteecho.com",
        "i.ytimg.com","i1.ytimg.com","i2.ytimg.com","i3.ytimg.com","i4.ytimg.com"
    )));
    private static final Pattern IMG=Pattern.compile("(?is)<img\\s+([^>]{1,12000})>");
    private static final Pattern SOURCE=Pattern.compile("(?i)(?:^|\\s)(?:data-)?src\\s*=\\s*([\"'])(.*?)\\1");
    private static final Pattern SKIP=Pattern.compile("(?i)(?:^|[/_\\-.])(?:logo|avatar|pixel|spacer|favicon|placeholder|banner|tracking|newsletter|sign-up|adserver|1x1)(?:[/_\\-.]|$)");
    static boolean allowed(String s){
        if(s==null||s.length()>2048||!s.startsWith("https://"))return false;
        try{
            URI uri=URI.create(s);
            String host=uri.getHost(),path=uri.getPath();
            return host!=null&&host.equals(uri.getRawAuthority())&&HOSTS.contains(host.toLowerCase(Locale.ROOT))
                &&uri.getRawFragment()==null&&path!=null&&path.length()>2&&!SKIP.matcher(path).find()
                &&!path.toLowerCase(Locale.ROOT).matches(".*\\.(?:svg|gif|mp4|mov|webm|m3u8|html?)$");
        }catch(IllegalArgumentException e){return false;}
    }
    private String primary,thumb;
    void field(String ns,String tag,Attributes a){
        boolean media=ns.contains("search.yahoo.com/mrss");
        boolean enclosure=tag.equals("enclosure")||tag.equals("link")&&"enclosure".equals(a.getValue("rel"));
        if(!(media&&(tag.equals("thumbnail")||tag.equals("content"))||enclosure))return;
        String url=a.getValue(tag.equals("link")?"href":"url");
        if(!allowed(url))return;
        String mime=a.getValue("type");
        if(mime!=null&&!mime.startsWith("image/"))return;
        if(tag.equals("thumbnail")){if(thumb==null)thumb=url;}
        else if(primary==null&&(mime!=null||"image".equals(a.getValue("medium"))||url.matches("(?i).+\\.(png|jpe?g|webp)(\\?.*)?")))primary=url;
    }
    String best(Map<String,String> fields){
        if(primary!=null)return primary;
        if(thumb!=null)return thumb;
        for(String key:new String[]{"description","summary","encoded","content"}){
            String html=fields.get(key);
            if(html==null)continue;
            Matcher m=IMG.matcher(html);
            while(m.find()){
                Matcher attr=SOURCE.matcher(m.group(1));
                if(attr.find()){
                    String url=attr.group(2).replace("&amp;","&").replace("&#038;","&").replace("&#38;","&").trim();
                    if(allowed(url))return url;
                }
            }
        }
        return null;
    }
}
