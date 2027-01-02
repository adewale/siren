// RFC 1951 reader for the embedded decoder, produced by tools/embed.mjs.
// Only the build's own payload is decoded. There is no public compressed
// input API. A fixed output length avoids growing copies of the output.
export function unpack(bytes,size) {
  const output=new Uint8Array(size);
  let bit=0,pos=0;
  function peek(n) {
    const i=bit>>>3;
    return ((bytes[i] | bytes[i+1]<<8 | bytes[i+2]<<16) >>> (bit&7)) & ((1<<n)-1);
  }
  function take(n) {
    const value=peek(n);
    bit+=n;
    if(bit>bytes.length*8) throw Error('Incomplete module');
    return value;
  }
  function tree(lengths) {
    const max=Math.max(...lengths);
    const table=new Uint16Array(1<<max);
    let code=0;
    for(let n=1;n<=max;n++){
      code<<=1;
      for(let sym=0;sym<lengths.length;sym++){
        if(lengths[sym]!==n) continue;
        let rev=0;
        for(let i=0;i<n;i++) rev=(rev<<1)|((code>>>i)&1);
        for(let j=rev;j<table.length;j+=1<<n) table[j]=(sym<<4)|n;
        code++;
      }
    }
    return ()=>{
      const entry=table[peek(max)];
      bit+=entry&15;
      if(!entry || bit>bytes.length*8) throw Error('Invalid module code');
      return entry>>>4;
    };
  }
  const order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
  function trees(type) {
    if(type===1) return [
      tree(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8)),
      tree(Array(32).fill(5))
    ];
    const literals=take(5)+257, distances=take(5)+1, count=take(4)+4;
    const codes=Array(19).fill(0);
    for(let i=0;i<count;i++) codes[order[i]]=take(3);
    const next=tree(codes), lengths=[];
    while(lengths.length<literals+distances){
      const code=next();
      if(code<16) lengths.push(code);
      else {
        const repeat=code===16?take(2)+3:code===17?take(3)+3:take(7)+11;
        const value=code===16?lengths.at(-1):0;
        for(let i=0;i<repeat;i++) lengths.push(value);
      }
    }
    return [tree(lengths.slice(0,literals)),tree(lengths.slice(literals))];
  }
  const lengths=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  let last=0;
  do {
    last=take(1);
    const type=take(2);
    if(type===3) throw Error('Invalid module block');
    if(!type) {
      bit=(bit+7)&~7;
      const count=take(16);
      if((take(16)^count)!==65535) throw Error('Invalid block length');
      for(let j=0;j<count;j++) output[pos++]=take(8);
      continue;
    }
    const [literal,distance]=trees(type);
    for(;;) {
      const code=literal();
      if(code<256){ output[pos++]=code; continue }
      if(code===256) break;
      const i=code-257;
      const run=lengths[i]+(i<8 || i===28 ? 0 : take((i>>>2)-1));
      const d=distance(), extra=(d>>>1)-1;
      const back=d<4 ? d+1 : ((2+(d&1))<<extra)+1+take(extra);
      if(back>pos || pos+run>size || i>28 || d>29) throw Error('Bad module distance or length');
      for(let j=0;j<run;j++,pos++) output[pos]=output[pos-back];
    }
  } while (!last);
  if(pos!==size) throw Error('Unexpected module length');
  return output;
}
