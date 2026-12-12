package io.github.kubanik21crypto.benger;

import org.json.JSONArray;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/** Closed, retryable server-side fence. No clocks, credentials, or clearing by elapsed time. */
final class GoogleSheetsRecovery {
    static JSONObject pending(JSONObject config) throws Exception {
        JSONObject p=config.getJSONObject("pending"),copy=new JSONObject();
        for(String k:new String[]{"schemaVersion","operationId","targetHash","baseHash","profileId","deviceId","range","inventory"})copy.put(k,p.get(k));
        if(p.has("authorizedDeletes"))copy.put("authorizedDeletes",p.get("authorizedDeletes"));
        GoogleSheetsWire.journal(copy,config.getString("profileId"),config.getString("deviceId"));
        if(!p.getString("expectedValuesDigest").matches("[a-f0-9]{64}"))throw new IllegalArgumentException();
        return p;
    }
    static JSONObject create(JSONObject config,JSONObject schema,JSONObject data,JSONObject metadata) throws Exception {
        JSONObject p=pending(config);JSONArray all=metadata.getJSONArray("sheets");
        if(all.length()!=8||metadata.optJSONArray("namedRanges")!=null&&metadata.getJSONArray("namedRanges").length()>0)throw new IllegalArgumentException();
        Set<Integer> occupied=retired(config);if(occupied.size()>65528)throw new IllegalArgumentException();Set<String> titles=new HashSet<>();
        for(int i=0;i<all.length();i++){JSONObject t=all.getJSONObject(i);if(t.optJSONArray("charts")!=null&&t.getJSONArray("charts").length()>0||t.optJSONArray("protectedRanges")!=null&&t.getJSONArray("protectedRanges").length()>0)throw new IllegalArgumentException();occupied.add(t.getJSONObject("properties").getInt("sheetId"));titles.add(t.getJSONObject("properties").getString("title"));}
        JSONObject oldIds=new JSONObject(),newIds=new JSONObject(),temporary=new JSONObject();SecureRandom random=new SecureRandom();String token=UUID.randomUUID().toString().replace("-","");int index=0;
        for(String name:GoogleSheetsWire.names(schema)){int old=GoogleSheetsWire.sheet(data,name).getJSONObject("properties").getInt("sheetId");if(!occupied.contains(old)||!titles.contains(name)||GoogleSheetsWire.sheet(metadata,name).getJSONObject("properties").getInt("sheetId")!=old)throw new IllegalArgumentException();int id=nextId(random,occupied);String temp="_BENGER_RECOVERY_"+token+"_"+(index++);if(titles.contains(temp))throw new IllegalArgumentException();oldIds.put(name,old);newIds.put(name,id);temporary.put(name,temp);}
        return new JSONObject().put("version",1).put("operationId",p.getString("operationId")).put("oldIds",oldIds).put("newIds",newIds).put("temporary",temporary);
    }
    static Set<Integer> retired(JSONObject config) throws Exception {Set<Integer> ids=new HashSet<>();if(config.has("retiredSheetIds")){JSONArray a=config.getJSONArray("retiredSheetIds");if(a.length()>65536)throw new IllegalArgumentException();for(int i=0;i<a.length();i++){int id=a.getInt(i);if(id<0||!ids.add(id))throw new IllegalArgumentException();}}return ids;}
    static int nextId(java.util.Random random,Set<Integer> occupied){int id;do{id=random.nextInt(1000000000)+10000;}while(occupied.contains(id));occupied.add(id);return id;}
    static void validate(JSONObject f,JSONObject p,JSONObject schema) throws Exception {
        if(f.length()!=5||f.getInt("version")!=1||!f.getString("operationId").equals(p.getString("operationId")))throw new IllegalArgumentException();Set<Integer> ids=new HashSet<>();Set<String> titles=new HashSet<>();
        for(String key:new String[]{"oldIds","newIds","temporary"})if(f.getJSONObject(key).length()!=8)throw new IllegalArgumentException();
        for(String name:GoogleSheetsWire.names(schema)){int old=f.getJSONObject("oldIds").getInt(name),next=f.getJSONObject("newIds").getInt(name);if(old<0||next<0||!ids.add(old)||!ids.add(next)||!f.getJSONObject("temporary").getString(name).matches("_BENGER_RECOVERY_[a-f0-9]{32}_[0-7]")||!titles.add(f.getJSONObject("temporary").getString(name)))throw new IllegalArgumentException();}
    }
    static String phase(JSONObject data,JSONObject schema,JSONObject fence) throws Exception {
        boolean old=true,next=true;for(String name:GoogleSheetsWire.names(schema)){int id=GoogleSheetsWire.sheet(data,name).getJSONObject("properties").getInt("sheetId");old&=id==fence.getJSONObject("oldIds").getInt(name);next&=id==fence.getJSONObject("newIds").getInt(name);}return next?"fenced":old?"retryable":"ambiguous";
    }
    static JSONObject body(JSONObject fence,JSONObject schema) throws Exception {
        JSONArray requests=new JSONArray();for(String name:GoogleSheetsWire.names(schema))requests.put(new JSONObject().put("updateSheetProperties",new JSONObject().put("properties",new JSONObject().put("sheetId",fence.getJSONObject("oldIds").getInt(name)).put("title",fence.getJSONObject("temporary").getString(name))).put("fields","title")));
        for(String name:GoogleSheetsWire.names(schema))requests.put(new JSONObject().put("duplicateSheet",new JSONObject().put("sourceSheetId",fence.getJSONObject("oldIds").getInt(name)).put("newSheetId",fence.getJSONObject("newIds").getInt(name)).put("newSheetName",name)));
        for(String name:GoogleSheetsWire.names(schema))requests.put(new JSONObject().put("deleteSheet",new JSONObject().put("sheetId",fence.getJSONObject("oldIds").getInt(name))));
        return new JSONObject().put("requests",requests).put("includeSpreadsheetInResponse",false);
    }
    static JSONObject state(JSONObject data,JSONObject schema,String spreadsheet,JSONObject ids) throws Exception {
        JSONObject matrix=GoogleSheetsWire.matrices(data,schema),tables=new JSONObject();
        for(String name:GoogleSheetsWire.names(schema)){JSONArray rows=matrix.getJSONArray(name),records=new JSONArray();for(int i=1;i<rows.length();i++)records.put(rows.get(i));tables.put(name,new JSONObject().put("sheetId",ids==null?GoogleSheetsWire.sheet(data,name).getJSONObject("properties").getInt("sheetId"):ids.getInt(name)).put("exists",true).put("columns",GoogleSheetsWire.header(schema,name)).put("rows",records));}
        return new JSONObject().put("spreadsheetId",spreadsheet).put("title",schema.getString("title")).put("schemaVersion",1).put("tables",tables);
    }
    static String proof(String raw,JSONObject expected) throws Exception {
        if(raw==null||raw.getBytes(StandardCharsets.UTF_8).length>GoogleSheetsWire.MAX_RESPONSE||!GoogleSheetsWire.canonical(new JSONObject(raw)).equals(GoogleSheetsWire.canonical(expected)))throw new IllegalArgumentException();
        byte[] digest=MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));StringBuilder out=new StringBuilder();for(byte b:digest)out.append(String.format("%02x",b&255));return out.toString();
    }
    /** Rebase only an exact old base, or acknowledge the exact target. All content is proved. */
    static String finish(JSONObject c,JSONObject schema,JSONObject data,String previousProof,String currentProof,JSONObject receipt) throws Exception {
        JSONObject p=pending(c),f=c.getJSONObject("recovery");validate(f,p,schema);Set<Integer> retired=retired(c);for(String name:GoogleSheetsWire.names(schema))if(retired.contains(f.getJSONObject("newIds").getInt(name)))throw new IllegalArgumentException();if(!"fenced".equals(phase(data,schema,f)))throw new IllegalArgumentException();
        String oldHash=proof(previousProof,state(data,schema,c.getString("spreadsheetId"),f.getJSONObject("oldIds"))),newHash=proof(currentProof,state(data,schema,c.getString("spreadsheetId"),null));
        boolean applied=oldHash.equals(p.getString("targetHash"));if(!applied&&!oldHash.equals(p.getString("baseHash")))throw new IllegalArgumentException();
        JSONObject baseline=c.optJSONObject("baseline");JSONArray inventory;
        if(applied){if(!GoogleSheetsWire.hash(GoogleSheetsWire.matrices(data,schema)).equals(p.getString("expectedValuesDigest")))throw new IllegalArgumentException();inventory=p.getJSONArray("inventory");}
        else{if(baseline!=null&&!baseline.getString("stateHash").equals(p.getString("baseHash")))throw new IllegalArgumentException();inventory=baseline==null?null:baseline.getJSONArray("inventory");}
        if(inventory!=null){if(receipt==null||receipt.length()!=6||receipt.getInt("schemaVersion")!=1||!receipt.getString("spreadsheetId").equals(c.getString("spreadsheetId"))||!receipt.getString("profileId").equals(c.getString("profileId"))||!receipt.getString("deviceId").equals(c.getString("deviceId"))||!receipt.getString("stateHash").equals(newHash)||!GoogleSheetsWire.canonical(receipt.getJSONArray("inventory")).equals(GoogleSheetsWire.canonical(inventory)))throw new IllegalArgumentException();c.put("baseline",receipt);}else if(receipt!=null)throw new IllegalArgumentException();
        for(String name:GoogleSheetsWire.names(schema))retired.add(f.getJSONObject("oldIds").getInt(name));if(retired.size()>65536)throw new IllegalArgumentException();java.util.List<Integer> ordered=new java.util.ArrayList<>(retired);java.util.Collections.sort(ordered);c.put("retiredSheetIds",new JSONArray(ordered));
        c.put("automationBaseValues",GoogleSheetsWire.hash(GoogleSheetsWire.matrices(data,schema)));c.remove("pending");c.remove("recovery");if(applied)c.put("lastSuccess",System.currentTimeMillis());String outcome=applied?"applied":"not-applied";c.put("lastRecovery",new JSONObject().put("outcome",outcome).put("confirmedAt",System.currentTimeMillis()));return outcome;
    }
}
