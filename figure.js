/* A white, unmarked articulated figure. All mesh coordinates, including
   control handles, use the same orthographic camera. No external assets. */
const Figure=(()=>{
 const rad=Math.PI/180, {sin,cos,sqrt,max,min}=Math;
 const yaw=-.205,pitch=.093,ca=cos(yaw),sa=sin(yaw),cb=cos(pitch),sb=sin(pitch);
 function project(x,y,z=0){
   const k=-x*sa+z*ca;
   return {x:x*ca+z*sa,y:y*cb+k*sb,z:k*cb-y*sb}
 }
 function plane(x,y){const u=x/ca;return {x:u,y:(y+u*sa*sb)/cb}}
 const head=[[-24,.15],[-23.5,5.1],[-22,10],[-19,14.8],[-15,18.4],[-10,20.7],[-4,21.8],[2,21.6],[8,20.3],[13,18.5],[18,15.1],[21.5,10.6],[23.3,6],[24,.1]];
 const chest=[[1,.1],[2,10,8],[4,17,11],[7,22,13.6],[11,24,15.3],[17,24.4,16],[24,23.9,16.2],[32,22.3,15.3],[41,19.9,14],[48.5,18.2,13],[51.3,17.5,12.4],[52,16.7,11.6],[52.5,14,10.2],[53,.1]];
 const pelvis=[[-14,.1],[-13,11,9],[-12,16,12],[-11,17.9,12.5],[-7,20,13.9],[-2,21.3,14.6],[3,20.7,14],[6,18,12],[9,12,10],[10,5,5],[10.3,.1]];
 const upper=[[-1,.1],[.5,6],[2,8.8],[5,9.9],[9,10.2],[15,10.2],[20,9.9],[26,9.3],[30,8.45],[31,8],[31.6,6.5],[31.9,.2]];
 const lower=[[4.6,.1],[5,5.8],[5.5,7.3],[7,8],[12,8.2],[18,7.9],[27,6.75],[31.4,6],[32,5.5],[32.2,.1]];
 const palm=[[.3,.1],[1,4.9,3.8],[3,6.6,5.2],[6,7.2,5.8],[10.5,7.25,6.1],[14,6.6,5.7],[17,4.9,4.3],[18.6,2.7,2.6],[19,.1]];
 const thigh=[[5.1,.1],[5.7,8,9],[7,10.35,11.25],[10.3,11.25,12.2],[17,11.55,12.6],[24,11.15,12],[33,10.4,11.1],[41,9.2,9.6],[43.3,8.75,9.25],[44,8.25,8.65],[44.35,.1]];
 const calf=[[5,.1],[5.3,7.4],[6.4,8.65,8.9],[12,9.45,9.9],[18,9.7,10.25],[25,9,9.7],[33,7.8,8.4],[41,6.75,7.1],[44.4,6.45,6.65],[45,6.1],[45.2,.1]];
 const foot=[[-5,.1],[-4,5.2,6,0,1],[-2,7.45,9.2,0,2],[0,8.75,13,0,5],[2.1,9.1,16.35,0,7.3],[4,9.35,17,0,7.9],[6.4,9.25,17,0,8],[7.4,8.65,16.1,0,8],[7.7,7,13,0,8],[7.7,.1,.1,0,8]];
 const ball=Array.from({length:17},(_,i)=>[-cos(i*Math.PI/16),max(.001,sin(i*Math.PI/16))]);
 const angles=n=>Array.from({length:n},(_,i)=>[cos(i*Math.PI*2/n),sin(i*Math.PI*2/n)]);
 const smooth=angles(40),quick=angles(16);
 function scene(b){
   const parts=[],shadows=[];
   function shape(o,a,profile,sz=1,z=0,albedo=1){
     parts.push({o,a:a*rad,profile,sz,z,albedo})
   }
   function along(o,a,d,x=0){return {x:o.x+x*cos(a*rad)-d*sin(a*rad),y:o.y+d*cos(a*rad)+x*sin(a*rad)}}
   function proxy(o,r,z=0){shadows.push([o.x,o.y,z,r])}
   function joint(p,r,z=0){shape(p,0,ball,r,z,.92);proxy(p,r*.82,z)}
   const base=b[0].start,neck=b[0].end;
   shape(b[1].end,b[1].a,head,1,1);proxy(b[1].end,20.4,1);
   shape(neck,b[0].a,chest);proxy(along(neck,b[0].a,17),17.6);proxy(along(neck,b[0].a,40),15.2);
   joint(neck,8.8);
   shape(base,0,pelvis);proxy(base,13);
   shape(along(base,b[0].a,-14.8),b[0].a,ball,12.7,0,.93);
   for(let side of [-1,1]){
     const u=b[side<0?2:4],v=b[side<0?3:5],l=b[side<0?6:8],f=b[side<0?7:9];
     joint(u.start,9);shape(u.start,u.a,upper);
     proxy(along(u.start,u.a,13),9.75);proxy(along(u.start,u.a,26),8.5);
     joint(u.end,7.5);shape(v.start,v.a,lower,1,1);
     proxy(along(v.start,v.a,16),7.3,1);joint(v.end,5.3,1.3);
     shape(v.end,v.a,palm,1,1.3);proxy(along(v.end,v.a,9),6,1.3);
     joint(l.start,10);shape(l.start,l.a,thigh);
     proxy(along(l.start,l.a,16),11);proxy(along(l.start,l.a,35),9.7);
     joint(l.end,8.7);shape(f.start,f.a,calf);
     proxy(along(f.start,f.a,18),9);proxy(along(f.start,f.a,34),7);
     joint(f.end,6.2);shape(f.end,0,foot);proxy(f.end,7,3);
   }
   return {parts,shadows}
 }
 // Polygonal surfaces of revolution with soft light and ambient occlusion.
 // Rasterise only when the pose or the size changes, even on a moving floor.
 function raster(ctx,b,scale,ox,oy,fast=false){
   const theta=fast?quick:smooth;
   const {parts,shadows}=scene(b);
   const {width:w,height:h}=ctx.canvas;
   const image=ctx.createImageData(w,h),pixels=new Uint32Array(image.data.buffer);
   const depth=new Float32Array(w*h);depth.fill(-1e4);
   function triangle(a,b,c){
     const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-a.x,vy=c.y-a.y;
     const area=ux*vy-uy*vx;
     if(area>-.00001)return;
     const x0=max(0,Math.ceil(min(a.x,b.x,c.x))),x1=min(w-1,Math.floor(max(a.x,b.x,c.x)));
     const y0=max(0,Math.ceil(min(a.y,b.y,c.y))),y1=min(h-1,Math.floor(max(a.y,b.y,c.y)));
     const dx=vy/area,ex=-uy/area;
     for(let y=y0;y<=y1;y++){
       let m=((x0-a.x)*vy-(y-a.y)*vx)/area,n=((y-a.y)*ux-(x0-a.x)*uy)/area;
       for(let x=x0;x<=x1;x++,m+=dx,n+=ex){
         if(m<-.00001||n<-.00001||m+n>1.00001)continue;
         const k=y*w+x,z=a.z+(b.z-a.z)*m+(c.z-a.z)*n;
         if(z<=depth[k])continue;
         depth[k]=z;
         const l=(a.l+(b.l-a.l)*m+(c.l-a.l)*n+.5)|0;
         pixels[k]=0xff000000|(l*65793)
       }
     }
   }
   for(const {o,a,profile,sz,z,albedo} of parts){
     const s=sin(a),c=cos(a);
     let prev=null;
     for(let k=0;k<profile.length;k+=fast&&profile===ball?2:1){
       const [y,r,d=r,x0=0,z0=0]=profile[k];
       const p=profile[max(0,k-1)],q=profile[min(k+1,profile.length-1)];
       const dY=q[0]-p[0],dR=q[1]-p[1],dD=(q[2]??q[1])-(p[2]??p[1]),dZ=(q[4]||0)-(p[4]||0);
       const ring=theta.map(([u,v])=>{
         const x=r*u+x0;
         const X=o.x+(c*x-s*y)*sz,Y=o.y+(s*x+c*y)*sz,Z=z+(d*v+z0)*sz;
         const nx=u*d*dY,ny=-d*u*dR*u-r*v*(dD*v+dZ),nz=v*r*dY;
         const len=sqrt(nx*nx+ny*ny+nz*nz)||1;
         const A=(nx*c-ny*s)/len,B=(ny*c+nx*s)/len,C=nz/len;
         let occ=0,shade=0;
         for(let j=0;j<shadows.length;j++){
           const t=shadows[j],i=t[0]-X,l=t[1]-Y,m=t[2]-Z,R=t[3];
           const dist=i*i+l*l+m*m;
           if(dist>R*R*42||dist<.1)continue;
           const facing=A*i+B*l+C*m;
           if(facing<-.35*R)continue;
           const inv=1/sqrt(dist);
           occ+=min(1,R*R*inv*inv)*min(1,(facing+R*.35)*inv);
           const light=(-.5*i-.78*l+.38*m)*inv;
           if(light>0)shade+=max(0,(light-1)*7+R*inv)*max(0,facing*inv)
         }
         const key=(-.51*A-.75*B+.42*C),edge=max(0,1-(C*ca-A*sa));
         const lit=161+92*max(0,min(1,(key+.29)/1.24))+13*C+9*B+18*edge*edge;
         const l=max(70,min(255,(lit-35*min(1,shade))*albedo/(1+.42*occ)));
         const point=project(X,Y,Z);
         return {x:ox+point.x*scale,y:oy+point.y*scale,z:point.z,l}
       });
       if(prev)for(let j=0;j<ring.length;j++){
         const r=(j+1)%ring.length;
         triangle(prev[j],prev[r],ring[j]);triangle(prev[r],ring[r],ring[j])
       }
       prev=ring
     }
   }
   ctx.putImageData(image,0,0)
 }
 function drawShadow(g,b){
   function oval(x,y,w,h,opacity){
     g.save();g.translate(x,y);g.scale(w,h);
     const grad=g.createRadialGradient(0,0,0,0,0,1);
     grad.addColorStop(0,'rgba(0,0,0,'+opacity+')');
     grad.addColorStop(.44,'rgba(0,0,0,'+opacity*.45+')');
     grad.addColorStop(1,'rgba(0,0,0,0)');
     g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore()
   }
   oval(14,1,92,10,.19);oval(36,-1,110,10,.12);
   for(const i of [7,9]){
     const {x,y}=b[i].end,pos=project(x,0,8),alpha=max(.02,min(1,1+(y+7)/11));
     oval(pos.x+1,pos.y+1,24,5.6,.25*alpha);
     oval(pos.x,pos.y+1,13,3.6,.72*alpha)
   }
 }
 return {project,plane,raster,drawShadow}
})();
if(typeof module!=='undefined')module.exports=Figure;
