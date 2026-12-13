package local.kc.signal;
import org.json.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
public final class ArticleTest{
 static void check(boolean v){if(!v)throw new AssertionError();}
 public static void main(String[] args)throws Exception{
  String title="County releases a progress report",address="https://example.org/news";
  String story="Neighbors in KCK watched as crews began water main repairs on the first block along the route through their neighborhood earlier this week. City staff said the work will allow residents to continue using water service at home during construction and avoid delays in the area.";
  String xml="<rss xmlns:content='http://purl.org/rss/1.0/modules/content/'><channel><item><title>"+title+"</title><link>"+address+"</link><description>Crews are working on the site.</description><content:encoded><![CDATA[<script>ignore()</script><p>"+story+"</p><p>"+story+"</p><footer>Hidden text</footer>]]></content:encoded></item></channel></rss>";
  JSONObject feed=new JSONObject().put("name","KCTV5").put("url","https://example.org/feed");
  JSONObject article=Feed.parse(xml,feed,1).getJSONObject(0);
  check(story.equals(article.getString("copy"))&&article.getString("basis").equals("article"));
  JSONObject g=Feed.parse(xml,feed.put("url","https://news.google.com/rss"),2).getJSONObject(0);
  check(!g.has("copy"));g.put("url","https://news.google.com/rss/articles/test");
  long stamp=System.currentTimeMillis();
  Feed.Pool pool=new Feed.Pool(stamp);
  pool.merge(new JSONArray().put(g).put(article).put(new JSONObject(g.toString())),false);
  check(pool.items.size()==1&&g.getString("copy").equals(story)&&g.getString("direct").equals(address));
  JSONObject watch=new JSONObject().put("terms",new JSONArray().put("water main")).put("places",new JSONArray().put("KCK"));
  check(WatchRules.match(watch,g));
  check(!WatchRules.match(watch.put("not",new JSONArray().put("residents")),g));
  check(ArticleText.retain(g,20000,stamp+11*Feed.DAY)==20000&&!g.has("copy"));
  check(!ArticleText.attach(new JSONObject().put("title",title),"",title,false).has("copy"));
  check(ArticleText.attach(new JSONObject(),story,story,false).getString("basis").equals("summary"));
  check(ArticleText.attach(new JSONObject(),story+" "+story+" "+story,"",true).getString("basis").equals("partial"));
  check(ArticleText.eligible("https://thebeaconnews.org/stories/2026/12/08/this-story/"));
  check(!ArticleText.eligible("https://thebeaconnews.org@other.org/stories/2026/12/08/this-story/"));
  check(!ArticleText.allowed("User-agent: *\nDisallow: /stories"));
  check(ArticleText.beacon("<div class=\"entry-content\"><p class=\"wp-block-paragraph\">"+story+"</p></article>subscribe-to-read").isEmpty());
  if(args.length>0){
   String text=ArticleText.plain(ArticleText.beacon(new String(Files.readAllBytes(Paths.get(args[0])),StandardCharsets.UTF_8)));
   System.out.println("Beacon page parse, words: "+ArticleText.words(text));
   check(text.length()>400);
  }
  System.out.println("PASS | feed content, duplicates, watchlist body, exclusions, expiry, fallback and page restrictions");
 }
}
