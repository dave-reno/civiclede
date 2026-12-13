package local.kc.signal;
import org.json.*;
import java.net.URLDecoder;
public final class RulesTest {
 static void check(boolean v){if(!v)throw new AssertionError();}
 public static void main(String[] args)throws Exception{
  JSONObject w=new JSONObject().put("name","Private").put("mode","digest").put("lang","en")
    .put("terms",new JSONArray().put("Water main").put("sewer")).put("must",new JSONArray().put("repairs"))
    .put("not",new JSONArray().put("planned")).put("places",new JSONArray().put("KCK"));
  JSONArray rules=new JSONArray().put(w);
  JSONObject item=new JSONObject().put("title","KCK water-main repairs");
  check(WatchRules.matches(rules,item,"digest"));
  check(!WatchRules.matches(rules,item,"soon"));
  check(!WatchRules.match(w,item.put("es",true)));item.put("es",false);
  for(String s:new String[]{"KCK planned water main repairs","water main repairs","KCK water main","KCK sewerage repairs"}){
   check(!WatchRules.match(w,item.put("title",s)));
  }
  item.put("title","KCK sewer repairs");
  check(!WatchRules.match(w.put("paused",true),item));
  check(!WatchRules.match(w.put("paused",false).put("until","2020-01-01"),item));
  check(WatchRules.match(w.put("until",""),item));
  JSONArray feeds=new JSONArray();WatchRules.extend(rules,feeds);check(feeds.length()==0);
  WatchRules.extend(new JSONArray().put(w.put("remote",true)),feeds);
  String q=URLDecoder.decode(feeds.getJSONObject(0).getString("url"),"UTF-8");
  check(q.contains("Kansas City")&&q.contains("water main")&&!q.contains("Private")&&!q.contains("KCK")&&!q.contains("planned"));
  System.out.println("PASS | background rules, opt-in search and scoped query");
 }
}
