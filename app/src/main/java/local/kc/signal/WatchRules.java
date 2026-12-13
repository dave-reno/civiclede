package local.kc.signal;
import java.util.*;
import java.time.LocalDate;
import java.net.URLEncoder;
import java.util.regex.Pattern;
import org.json.*;

// Keep the background matcher independent of Android and usable in JVM tests.
final class WatchRules {
    private static final Pattern spanish=Pattern.compile("\\b(para|los|las|del|por|tras|en|como|con|hacia|desde|cachorro|cachorra|adoptad[oa]s?|adoptan|muere|mueren|fallece|choque|motociclista|reanuda|rescatado|rescatada|anuncian|anuncia|accidente|reabre|reabren|vecinos|retrasos|perrito|perrita|perro|gato)\\b|[ñáéíóú¿¡]");
    private static final Pattern separators=Pattern.compile("[^\\p{L}\\p{N}]+");
    private static String norm(String s){return " "+separators.matcher(s.toLowerCase(Locale.ROOT)).replaceAll(" ").trim()+" ";}
    static boolean enabled(JSONObject w){
        String end=w.optString("until","");
        return !w.optBoolean("paused")&&(end.isEmpty()||end.compareTo(LocalDate.now().toString())>=0);
    }
    static boolean passes(JSONArray words,String text,boolean all){
        if(words==null||words.length()==0)return all;
        for(int i=0;i<words.length();i++){
            boolean hit=text.contains(norm(words.optString(i)));
            if(hit!=all)return hit;
        }
        return all;
    }
    static boolean match(JSONObject w,JSONObject item){
        String title=item.optString("title").toLowerCase(Locale.ROOT),text=norm(title)+" | "+norm(item.optString("copy"));
        String lang=w.optString("lang");
        boolean es=item.optBoolean("es")||spanish.matcher(title).find();
        JSONArray places=w.optJSONArray("places");
        return enabled(w)&&(lang.isEmpty()||lang.equals(es?"es":"en"))
            &&passes(w.optJSONArray("terms"),text,false)&&passes(w.optJSONArray("must"),text,true)
            &&!passes(w.optJSONArray("not"),text,false)&&(places==null||places.length()==0||passes(places,text,false));
    }
    static boolean matches(JSONArray watches,JSONObject item,String mode){
        if(watches!=null)for(int i=0;i<watches.length();i++){
            JSONObject w=watches.optJSONObject(i);
            if(w!=null&&mode.equals(w.optString("mode"))&&match(w,item))return true;
        }
        return false;
    }
    static void extend(JSONArray watches,JSONArray feeds)throws Exception{
        if(watches==null)return;
        for(int i=0;i<watches.length();i++){
            JSONObject w=watches.getJSONObject(i);
            if(!enabled(w)||!w.optBoolean("remote"))continue;
            JSONArray terms=w.optJSONArray("terms");if(terms==null)continue;
            ArrayList<String> q=new ArrayList<>();
            for(int j=0;j<Math.min(6,terms.length());j++){
                String word=norm(terms.optString(j)).trim();
                if(!word.isEmpty())q.add("\""+word.substring(0,Math.min(52,word.length()))+"\"");
            }
            if(q.isEmpty())continue;
            String query="\"Kansas City\" ("+String.join(" OR ",q)+") when:10d";
            String url="https://news.google.com/rss/search?q="+URLEncoder.encode(query,"UTF-8")+"&hl=en-US&gl=US&ceid=US:en";
            feeds.put(new JSONObject().put("name","Watchlist · "+w.optString("name")).put("url",url).put("local",true).put("dynamic",true).put("group","Watchlist searches"));
        }
    }
}
