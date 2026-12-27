// Rune atlas drawn once. Beam segments stay in world coordinates.
const seal=tex(1024,(c)=>{
 c.translate(512,512);c.strokeStyle='#fff';c.shadowColor='#ccffff';c.shadowBlur=7
 function line(points,w=3){c.beginPath();for(let [x,y]of points)c.lineTo(x,y);c.lineWidth=w;c.stroke()}
 for(let [r,w]of [[485,3],[463,6],[397,3],[378,2],[256,4],[238,2],[148,3],[130,5]]){
 c.beginPath();c.arc(0,0,r,0,PI*2);c.lineWidth=w;c.stroke()}
 for(let i=0;i<48;i++){
 c.rotate(PI/24)
 if(i%6===0){
 line([[0,142],[56,223],[0,385],[-56,223],[0,142]],4)
 line([[0,311],[22,353],[0,393],[-22,353],[0,311]],5)
 line([[-22,429],[0,403],[22,429],[0,456],[-22,429]],6)
 }else{
 line([[0,407],[0,449],[-12,438],[12,418]],4)
 line([[i%2?12:-12,445],[0,430],[i%3?13:-13,415]],3)}
 line([[0,258],[0,i%3?270:294]],3)
 }
 for(let j=0;j<8;j++){c.rotate(PI/4);line([[0,124],[30,36],[86,86]],4)}
})
