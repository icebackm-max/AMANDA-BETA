const graph = () => 'https://graph.facebook.com/' + (process.env.META_GRAPH_VERSION || 'v23.0');
const headers = () => ({ Authorization: 'Bearer ' + process.env.META_ACCESS_TOKEN });
function required(name) { const value=process.env[name]; if(!value) throw new Error('Missing environment variable ' + name); return value; }
export async function sendWhatsApp(to, payload) {
  const phoneId=required('META_PHONE_NUMBER_ID');
  const response=await fetch(graph()+'/'+phoneId+'/messages',{method:'POST',headers:{...headers(),'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to,...payload})});
  const data=await response.json();
  if(!response.ok) throw new Error('Meta send failed ('+response.status+'): '+JSON.stringify(data).slice(0,500));
  return data;
}
export const sendText=(to,body)=>sendWhatsApp(to,{type:'text',text:{preview_url:false,body:String(body).slice(0,4000)}});
export async function getMedia(mediaId) {
  const response=await fetch(graph()+'/'+mediaId,{headers:headers()});
  const data=await response.json();
  if(!response.ok || !data.url) throw new Error('Unable to resolve WhatsApp media URL');
  const media=await fetch(data.url,{headers:headers()});
  if(!media.ok) throw new Error('Unable to download WhatsApp media');
  const buffer=Buffer.from(await media.arrayBuffer());
  if(buffer.length>15*1024*1024) throw new Error('Media exceeds the configured 15 MB processing limit');
  return {buffer,mimeType:media.headers.get('content-type')||'application/octet-stream'};
}
export async function uploadAndSendMedia(to,buffer,mimeType,caption='') {
  const phoneId=required('META_PHONE_NUMBER_ID');
  const form=new FormData();
  form.append('messaging_product','whatsapp');
  form.append('file',new Blob([buffer],{type:mimeType}),mimeType.startsWith('video/')?'tutorial.mp4':'reply.bin');
  const uploaded=await fetch(graph()+'/'+phoneId+'/media',{method:'POST',headers:headers(),body:form});
  const data=await uploaded.json();
  if(!uploaded.ok || !data.id) throw new Error('WhatsApp media upload failed');
  const type=mimeType.startsWith('video/')?'video':mimeType.startsWith('audio/')?'audio':'document';
  return sendWhatsApp(to,{type,[type]:{id:data.id,...(caption?{caption}:{})}});
}
