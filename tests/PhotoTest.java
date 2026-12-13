package local.kc.signal;
import org.json.*;

public final class PhotoTest {
 static void check(boolean ok){if(!ok)throw new AssertionError();}
 static JSONObject parse(String body,String url,String title)throws Exception{
  String xml="<rss xmlns:media='http://search.yahoo.com/mrss/'><channel><image><url>https://fox4kc.com/logo.jpg</url></image><item><title>"+title+"</title><link>"+url+"</link>"+body+"</item></channel></rss>";
  return Feed.parse(xml,new JSONObject().put("name","FOX4 KC").put("url",url),1).getJSONObject(0);
 }
 public static void main(String[] args)throws Exception{
  String page="https://fox4kc.com/news/example",pic="https://fox4kc.com/photo.jpg",search="https://news.google.com/rss";
  String other="https://thebeaconnews.org/test.png",title="County reopens bridge";
  String thumb="<media:thumbnail url='"+other+"'/>";
  String body="<description><![CDATA[<img src='https://fox4kc.com/logo.png'><img src='"+pic+"?x=1&amp;y=2'>]]></description>";
  String image="<media:content type='image/jpeg' url='"+pic+"'/>";
  check(parse(thumb+image,page,title).getString("photo").equals(pic));
  check(parse(thumb,page,title).getString("photo").equals(other));
  check(parse(body,page,title).getString("photo").equals(pic+"?x=1&y=2"));
  check(parse("<enclosure type='image/png' url='"+other+"'/>",page,title).getString("photo").equals(other));
  check(!parse(image,search,title).has("photo"));
  check(!parse("<enclosure type='video/mp4' url='"+pic+"'/>",page,title).has("photo"));
  for(String s:new String[]{"http://fox4kc.com/test.jpg","https://fox4kc.com@localhost/a.jpg","https://example.com/img.jpg","https://fox4kc.com/logo.png","https://fox4kc.com:8443/test.png","file:///a.jpg","data:image/svg+xml,x","https://fox4kc.com/track.svg"})check(!FeedPhoto.allowed(s));
  Feed.Pool pool=new Feed.Pool(System.currentTimeMillis());
  pool.merge(new JSONArray().put(parse("",search,title)).put(parse(image,page,title)).put(parse("",search,title)),false);
  check(pool.items.size()==1&&pool.items.get(0).getString("photo").equals(pic));
  pool.merge(new JSONArray().put(parse("",page,"Weather forecast")),false);
  check(!pool.items.get(0).has("photo"));
  System.out.println("PASS | image selection, media, RSS, HTML, rejected URLs, Google duplicates and changed headlines");
 }
}
