export async function verifyAnswer(stream, reservation) {
 const limit=2097152;
 if (!Number.isInteger(reservation.byte_count)||reservation.byte_count<1||reservation.byte_count>limit||!['identity','gzip'].includes(reservation.encoding)||!/^[0-9a-f]{64}$/.test(reservation.byte_sha256)) throw Error('Invalid reservation');
 async function bounded(source,max){
  const reader=source.getReader();const chunks=[];let size=0;
  try {while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw Error('Size limit exceeded');chunks.push(value);}}
  catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}return bytes;
 }
 const raw=await bounded(stream,reservation.byte_count);
 if(raw.length!==reservation.byte_count)throw Error('Size mismatch');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==reservation.byte_sha256)throw Error('Hash mismatch');
 const decoded=reservation.encoding==='gzip'?await bounded(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')),limit):raw;
 const answer=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
 if(!answer||typeof answer!=='object'||Array.isArray(answer))throw Error('Invalid answer');
 return {answer,sha256:hash,bytes:raw.length};
}
