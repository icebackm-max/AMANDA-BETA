const base=()=> (process.env.AI_BASE_URL||'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/+$/,'');
export async function answer(text, image=null) {
  if(!process.env.AI_API_KEY || !process.env.AI_MODEL) return 'ICEBACK AI is still being configured. Please try again later.';
  const content=[];
  if(text) content.push({type:'text',text:String(text).slice(0,6000)});
  if(image) {
    const supported=['image/jpeg','image/png','image/webp'];
    if(!supported.includes(image.mimeType)) throw new Error('Please send a JPEG, PNG or WebP image.');
    content.push({type:'image_url',image_url:{url:'data:'+image.mimeType+';base64,'+image.buffer.toString('base64')}});
  }
  const response=await fetch(base()+'/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.AI_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(45000),body:JSON.stringify({model:process.env.AI_MODEL,temperature:0.35,max_tokens:1000,messages:[
    {role:'system',content:'You are ICEBACK AI, a professional, accurate, multilingual assistant. Detect the user language and answer in the same language and script. Support English, Shona, Ndebele, Zulu, Swahili, French, Portuguese, Arabic, Chinese, Japanese, Hindi and other African languages. Give simple step-by-step phone instructions. Help with general questions, education, everyday life, prayers and respectful faith discussions. Never invent live search results, facts, citations or certainty. If you cannot verify something, say so. Never ask for passwords, PINs, OTPs or bank credentials. For medical/legal/financial matters give general information, do not diagnose or guarantee outcomes, and recommend qualified help for serious issues. Be concise and kind.'},
    {role:'user',content:content.length===1&&!image?content[0].text:content}
  ]})});
  const data=await response.json();
  if(!response.ok) throw new Error('AI provider error '+response.status+': '+JSON.stringify(data).slice(0,400));
  const result=data.choices?.[0]?.message?.content;
  return typeof result==='string'?result:(Array.isArray(result)?result.map(x=>x.text||'').join('\n'):'') || 'I could not prepare a reliable answer. Please try again.';
}
