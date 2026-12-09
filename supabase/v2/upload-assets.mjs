// Node 20+, npm install @supabase/supabase-js. Staging only.
import {createClient} from '@supabase/supabase-js';
import {createHash} from 'node:crypto';
const {FD2_STAGING_URL:url,FD2_STAGING_SERVICE_KEY:key,FD2_CONFIRM_STAGING:confirm}=process.env;
if(!url||!key||confirm!==url||url.includes('ayvwsexnxvjjcrbtyoof')) throw Error('Explicit separate staging project required');
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const bucket=db.storage.from('fundesk-exam-assets');
const hash=b=>createHash('sha256').update(b).digest('hex');
const check=r=>{if(r.error)throw Error(r.error.message);return r.data};
let count=0;
for(let offset=0;;offset+=20){
 const rows=check(await db.from('fd2_exam_assets').select('owner_id,fingerprint,image_data').order('owner_id').order('fingerprint').range(offset,offset+19));
 for(const row of rows){
  if(hash(row.image_data)!==row.fingerprint)throw Error('Source hash mismatch');
  const m=/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/.exec(row.image_data);
  if(!m)throw Error('Unsupported image format; retain source');
  const bytes=Buffer.from(m[2],'base64'), path=row.owner_id+'/'+row.fingerprint;
  if(bytes.toString('base64')!==m[2])throw Error('Noncanonical base64');
  const upload=await bucket.upload(path,bytes,{contentType:m[1],upsert:false});
  // Existing objects are acceptable only if downloaded bytes match.
  const blob=check(await bucket.download(path));
  if(hash(Buffer.from(await blob.arrayBuffer()))!==hash(bytes))throw Error('Storage verification failed');
  check(await db.from('fd2_asset_uploads').upsert({owner_id:row.owner_id,fingerprint:row.fingerprint,object_path:path,byte_sha256:hash(bytes)}));
  count++;
 }
 if(rows.length<20)break;
}
console.log('Verified assets:',count);
