package io.github.kubanik21crypto.benger;
import org.json.*;
/** Closed read-only source; never the RAW DATA destination. */
final class TrainingSourceProtocol {
    final String SOURCE_ID;
    int columns=14;
    TrainingSourceProtocol(String id){selected(id,"application/vnd.google-apps.spreadsheet");SOURCE_ID=id;}
    static void selected(String id,String mime){if(id==null||!id.matches("[A-Za-z0-9_-]{10,200}")||RecipeSourceProtocol.SOURCE_ID.equals(id)||!"application/vnd.google-apps.spreadsheet".equals(mime))throw new IllegalArgumentException();}
    static final String TAB="BENGER_TRAINING_PLANS";
    static final int CHUNK_SIZE=20000;
    static final class Invalid extends IllegalArgumentException { final String code; Invalid(String code){super(code);this.code=code;} }
    static Object sourceValue(JSONObject cell) throws Exception {
        if(!cell.has("userEnteredValue"))return JSONObject.NULL;
        JSONObject v=cell.getJSONObject("userEnteredValue");
        if(v.length()!=1)throw new Invalid("source-metadata-value");
        Object text=v.opt("stringValue"),number=v.opt("numberValue");
        if(text instanceof String&&((String)text).length()<=5000)return text;
        if(number instanceof Number&&Double.isFinite(((Number)number).doubleValue()))return number;
        throw new Invalid("source-metadata-value");
    }
    static String payloadValue(JSONObject cell) throws Exception {
        JSONObject v=cell.optJSONObject("userEnteredValue");
        if(v==null||v.length()!=1||!(v.opt("stringValue") instanceof String))throw new Invalid("source-payload-type");
        String text=v.getString("stringValue");
        if(text.isEmpty()||text.length()>CHUNK_SIZE||Character.isHighSurrogate(text.charAt(text.length()-1))||Character.isLowSurrogate(text.charAt(0)))throw new Invalid("source-payload-length");
        return text;
    }
    void assertUnchanged(JSONObject first,JSONObject second)throws Exception{if(!GoogleSheetsWire.hash(first).equals(GoogleSheetsWire.hash(second)))throw new Invalid("source-changing");}
    String revisionProof(JSONObject file)throws Exception{Object v=file.opt("version");if(!(v instanceof String)||!((String)v).matches("[0-9]{1,30}"))return null;return GoogleSheetsWire.hash(new JSONObject().put("sourceId",SOURCE_ID).put("version",v));}
    static final int MAX_BYTES=8*1024*1024;
    String endpoint(){return endpoint(TAB);}
    String endpoint(String tab){checkTab(tab);return "https://sheets.googleapis.com/v4/spreadsheets/"+SOURCE_ID+"?includeGridData=true&ranges="+tab+"!A:L&ranges="+tab+"!N:"+columnName(columns)+"&ranges="+tab+"!M1&fields=spreadsheetId,sheets(properties(title,gridProperties(columnCount)),data(startRow,startColumn,rowData(values(userEnteredValue))))";}
    void file(JSONObject data) throws Exception {if(!SOURCE_ID.equals(data.getString("id"))||!"application/vnd.google-apps.spreadsheet".equals(data.getString("mimeType"))||data.optBoolean("trashed"))throw new IllegalArgumentException();}
    static String account(String account) throws Exception{return GoogleSheetsWire.hash(account.toLowerCase(java.util.Locale.ROOT));}
    static String columnName(int n){if(n<14||n>18278)throw new IllegalArgumentException();String out="";while(n>0){n--;out=(char)('A'+n%26)+out;n/=26;}return out;}
    int readColumns(JSONObject data)throws Exception{blocks(data,TAB);int n=data.getJSONArray("sheets").getJSONObject(0).getJSONObject("properties").getJSONObject("gridProperties").getInt("columnCount");columnName(n);return n;}
    static void checkTab(String tab){if(!TAB.equals(tab))throw new IllegalArgumentException();}
    private JSONArray blocks(JSONObject data,String tab) throws Exception {checkTab(tab);
        if(!SOURCE_ID.equals(data.getString("spreadsheetId")))throw new IllegalArgumentException();JSONArray sheets=data.getJSONArray("sheets");if(sheets.length()!=1||!tab.equals(sheets.getJSONObject(0).getJSONObject("properties").getString("title")))throw new IllegalArgumentException();return sheets.getJSONObject(0).getJSONArray("data");
    }
    JSONArray metadata(JSONObject data) throws Exception {return metadata(data,TAB);}
    JSONArray metadata(JSONObject data,String tab) throws Exception {
        JSONArray rows=new JSONArray(),blocks=blocks(data,tab);
        for(int i=0;i<blocks.length();i++){JSONObject block=blocks.getJSONObject(i);int start=block.optInt("startRow",0),column=block.optInt("startColumn",0);JSONArray raw=block.optJSONArray("rowData");if(raw==null)continue;
            for(int j=0;j<raw.length();j++){int rowIndex=start+j;if(rowIndex>=3000||rowIndex<0)throw new IllegalArgumentException();while(rows.length()<=rowIndex)rows.put(new JSONArray());JSONArray out=rows.getJSONArray(rowIndex),cells=raw.getJSONObject(j).optJSONArray("values");if(cells==null)continue;
                for(int k=0;k<cells.length();k++){int c=column+k;Object value=sourceValue(cells.getJSONObject(k));if(c>13){if(value==JSONObject.NULL||"".equals(value))continue;throw new Invalid("training-columns");}if(c<0||c==12&&rowIndex!=0||out.optJSONObject(c)!=null&&out.getJSONObject(c).has("userEnteredValue"))throw new IllegalArgumentException();while(out.length()<14)out.put(new JSONObject());out.put(c,cells.getJSONObject(k));}
            }
        }headers(rows);return rows;
    }
    static final String[] HEADERS={"schema_version","package_id","record_type","status","published_at","block_from","block_to","namespace","label","session_count","chunk_count","chunk_index","payload_json","content_sha256"};
    static void headers(JSONArray rows)throws Exception{if(rows.length()==0)throw new Invalid("training-header");for(int i=0;i<14;i++)if(!HEADERS[i].equals(cell(rows,0,i)))throw new Invalid("training-header");}
    private static String cell(JSONArray rows,int row,int col) throws Exception {JSONArray cells=rows.getJSONArray(row);return col>=cells.length()?"":(cells.getJSONObject(col).has("userEnteredValue")?String.valueOf(sourceValue(cells.getJSONObject(col))):"");}
    static java.util.List<Integer> readyRows(JSONArray rows) throws Exception {
        java.util.Map<String,Integer> manifests=new java.util.HashMap<>();java.util.Set<String> ready=new java.util.HashSet<>();
        for(int i=1;i<rows.length();i++)if("MANIFEST".equals(cell(rows,i,2))){String id=cell(rows,i,1);manifests.put(id,manifests.getOrDefault(id,0)+1);if("READY".equals(cell(rows,i,3)))ready.add(id);}
        java.util.List<Integer> result=new java.util.ArrayList<>();for(int i=1;i<rows.length();i++){String id=cell(rows,i,1);if("CHUNK".equals(cell(rows,i,2))&&ready.contains(id)&&manifests.get(id)==1)result.add(i);}
        if(result.size()>256)throw new IllegalArgumentException();return result;
    }
    String payloadEndpoint(java.util.List<Integer> rows){return payloadEndpoint(rows,TAB);}
    String payloadEndpoint(java.util.List<Integer> rows,String tab){checkTab(tab);StringBuilder url=new StringBuilder("https://sheets.googleapis.com/v4/spreadsheets/"+SOURCE_ID+"?includeGridData=true");for(int row:rows){if(row<1||row>=3000)throw new IllegalArgumentException();url.append("&ranges="+tab+"!M").append(row+1);}return url.append("&fields=spreadsheetId,sheets(properties(title,gridProperties(columnCount)),data(startRow,startColumn,rowData(values(userEnteredValue))))").toString();}
    void payload(JSONArray rows,JSONObject data,java.util.Set<Integer> allowed) throws Exception {payload(rows,data,allowed,TAB);}
    void payload(JSONArray rows,JSONObject data,java.util.Set<Integer> allowed,String tab) throws Exception {
        java.util.Set<Integer> seen=new java.util.HashSet<>();JSONArray blocks=blocks(data,tab);for(int i=0;i<blocks.length();i++){JSONObject block=blocks.getJSONObject(i);if(block.optInt("startColumn",0)!=12)throw new IllegalArgumentException();int start=block.optInt("startRow",0);JSONArray raw=block.optJSONArray("rowData");if(raw==null)continue;for(int j=0;j<raw.length();j++){int row=start+j;if(!allowed.contains(row)||!seen.add(row))throw new IllegalArgumentException();JSONArray values=raw.getJSONObject(j).optJSONArray("values");if(values==null)continue;if(values.length()!=1)throw new IllegalArgumentException();payloadValue(values.getJSONObject(0));JSONArray target=rows.getJSONArray(row);while(target.length()<14)target.put(new JSONObject());target.put(12,values.getJSONObject(0));}}
    }
    JSONObject materialize(JSONArray rows) throws Exception {return materialize(rows,TAB);}
    JSONObject materialize(JSONArray rows,String tab) throws Exception {checkTab(tab);JSONArray data=new JSONArray();for(int i=0;i<rows.length();i++)data.put(new JSONObject().put("values",rows.getJSONArray(i)));return new JSONObject().put("spreadsheetId",SOURCE_ID).put("sheets",new JSONArray().put(new JSONObject().put("properties",new JSONObject().put("title",tab)).put("data",new JSONArray().put(new JSONObject().put("rowData",data)))));}
}
