import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import ThreeGlobe from "three-globe";
import {
  Color,
  Mesh,
  MeshPhongMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

type Position = {
  order:number;
  startLat:number;
  startLng:number;
  endLat:number;
  endLng:number;
  arcAlt:number;
};

type GlobeConfig = {
  pointSize:number;
  globeColor:string;
  emissive:string;
  emissiveIntensity:number;
  shininess:number;
  polygonColor:string;
  atmosphereColor:string;
  atmosphereAltitude:number;
  arcTime:number;
  arcLength:number;
  rings:number;
  maxRings:number;
  initialPosition:{lat:number;lng:number};
  autoRotate:boolean;
  autoRotateSpeed:number;
};

const GLOBE_GEOJSON_URL =
  "https://raw.githubusercontent.com/AlexAyvazian/Network-Map/main/occu-med-map/src/features/landing/globe.json";

const globeConfig:GlobeConfig = {
  pointSize:0.8,
  globeColor:"#8e949d",
  emissive:"#d9dde4",
  emissiveIntensity:0.12,
  shininess:1.35,
  polygonColor:"rgba(248,249,252,0.97)",
  atmosphereColor:"#ffffff",
  atmosphereAltitude:0.09,
  arcTime:2100,
  arcLength:0.92,
  rings:1,
  maxRings:2.6,
  initialPosition:{lat:12,lng:70},
  autoRotate:true,
  autoRotateSpeed:0.42,
};

const routes:Position[] = [
  {order:1,startLat:37.77,startLng:-122.42,endLat:51.51,endLng:-0.13,arcAlt:0.27},
  {order:2,startLat:51.51,startLng:-0.13,endLat:1.35,endLng:103.82,arcAlt:0.30},
  {order:3,startLat:1.35,startLng:103.82,endLat:-33.87,endLng:151.21,arcAlt:0.20},
  {order:4,startLat:25.20,startLng:55.27,endLat:-1.29,endLng:36.82,arcAlt:0.15},
  {order:5,startLat:35.68,startLng:139.69,endLat:1.35,endLng:103.82,arcAlt:0.16},
  {order:6,startLat:-26.20,startLng:28.04,endLat:51.51,endLng:-0.13,arcAlt:0.25},
  {order:7,startLat:40.71,startLng:-74.00,endLat:34.05,endLng:-118.24,arcAlt:0.22},
  {order:8,startLat:41.88,startLng:-87.63,endLat:35.68,endLng:139.69,arcAlt:0.28},
];

function LandingGlobe({paused,reducedMotion}:{paused:boolean;reducedMotion:boolean}) {
  const globe = useMemo(() => new ThreeGlobe({animateIn:false}), []);

  useEffect(() => {
    const material = globe.globeMaterial() as MeshPhongMaterial;
    material.color = new Color(globeConfig.globeColor);
    material.emissive = new Color(globeConfig.emissive);
    material.emissiveIntensity = globeConfig.emissiveIntensity;
    material.shininess = globeConfig.shininess;
    material.specular = new Color("#ffffff");

    const points = [
      ...new Map(
        routes.flatMap((d) => [
          {lat:d.startLat,lng:d.startLng,color:"#ffffff"},
          {lat:d.endLat,lng:d.endLng,color:"#f2f3f5"},
        ]).map((point) => [`${point.lat}:${point.lng}`,point]),
      ).values(),
    ];

    globe
      .showAtmosphere(true)
      .atmosphereColor(globeConfig.atmosphereColor)
      .atmosphereAltitude(globeConfig.atmosphereAltitude)
      .arcsData(routes)
      .arcStartLat("startLat")
      .arcStartLng("startLng")
      .arcEndLat("endLat")
      .arcEndLng("endLng")
      .arcAltitude("arcAlt")
      .arcColor(() => "#ffffff")
      .arcStroke(0.28)
      .arcDashLength(reducedMotion?1:globeConfig.arcLength)
      .arcDashGap(reducedMotion?0:14)
      .arcDashInitialGap("order")
      .arcDashAnimateTime(reducedMotion?0:globeConfig.arcTime)
      .pointsData(points)
      .pointColor("color")
      .pointsMerge(true)
      .pointAltitude(0)
      .pointRadius(globeConfig.pointSize)
      .ringsData(reducedMotion?[]:points)
      .ringColor(() => "rgba(255,255,255,0.82)")
      .ringMaxRadius(globeConfig.maxRings)
      .ringPropagationSpeed(3)
      .ringRepeatPeriod(
        (globeConfig.arcTime*globeConfig.arcLength)/
          Math.max(globeConfig.rings,1),
      );

    if(reducedMotion) globe.pauseAnimation();
    else globe.resumeAnimation();

    let cancelled=false;
    fetch(GLOBE_GEOJSON_URL)
      .then((response)=>response.ok?response.json():Promise.reject(new Error("globe geometry unavailable")))
      .then((geo:{features?:object[]})=>{
        if(cancelled||!Array.isArray(geo.features)) return;
        globe
          .hexPolygonsData(geo.features)
          .hexPolygonResolution(4)
          .hexPolygonMargin(0.32)
          .hexPolygonAltitude(0.008)
          .hexPolygonColor(()=>globeConfig.polygonColor);
      })
      .catch(()=>{});

    return ()=>{
      cancelled=true;
      globe.pauseAnimation();
    };
  },[globe,reducedMotion]);

  useEffect(()=>()=> {
    globe.pauseAnimation();
    globe.traverse((object)=>{
      const mesh=object as Mesh;
      mesh.geometry?.dispose();
      if(mesh.material){
        const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
        materials.forEach((material)=>material.dispose());
      }
    });
  },[globe]);

  const position = useMemo(()=>{
    const lat=(globeConfig.initialPosition.lat*Math.PI)/180;
    const lng=(globeConfig.initialPosition.lng*Math.PI)/180;
    return new Vector3(
      300*Math.cos(lat)*Math.sin(lng),
      300*Math.sin(lat),
      300*Math.cos(lat)*Math.cos(lng),
    );
  },[]);

  return (
    <Canvas
      dpr={[1,1.5]}
      frameloop={paused?"never":"always"}
      gl={{alpha:true,antialias:true}}
      camera={{fov:50,near:0.1,far:1800,position}}
    >
      <ambientLight color="#ffffff" intensity={0.46}/>
      <directionalLight color="#ffffff" position={[-420,120,360]} intensity={1.30}/>
      <directionalLight color="#cfd5de" position={[-160,420,-220]} intensity={0.56}/>
      <pointLight color="#ffffff" position={[240,220,220]} intensity={1.15}/>
      <primitive object={globe}/>
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minDistance={300}
        maxDistance={300}
        autoRotate={globeConfig.autoRotate&&!paused&&!reducedMotion}
        autoRotateSpeed={globeConfig.autoRotateSpeed}
        minPolarAngle={Math.PI/3.5}
        maxPolarAngle={Math.PI-Math.PI/3}
      />
    </Canvas>
  );
}

const vertexShader = `
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = `
precision highp float;
uniform float uTime, uAttenuation, uLineThickness;
uniform float uBaseRadius, uRadiusStep, uScaleRate;
uniform float uOpacity, uNoiseAmount, uFadeIn, uFadeOut;
uniform float uGlobeRadius, uBurst;
uniform vec2 uResolution;
uniform vec3 uColor, uColorTwo;
uniform int uRingCount;
const float HP = 1.5707963;
const float CYCLE = 3.45;

float fade(float t) {
  return t < uFadeIn ? smoothstep(0.0, uFadeIn, t) : 1.0 - smoothstep(uFadeOut, CYCLE - 0.2, t);
}
float ring(vec2 p, float cut, float t0, float px) {
  float t = clamp(uTime - t0, 0.0, CYCLE);
  float r = uBaseRadius + (t / CYCLE) * uScaleRate;
  float d = abs(length(p) - r);
  float a = atan(abs(p.y), abs(p.x)) / HP;
  float th = max(1.0 - a, 0.5) * px * uLineThickness;
  float h = (1.0 - smoothstep(th, th * 1.5, d)) + 1.0;
  d += pow(cut * a, 3.0) * r;
  return h * exp(-uAttenuation * d) * fade(t);
}
void main() {
  float px = 1.0 / min(uResolution.x, uResolution.y);
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution.xy) * px;
  vec3 c = vec3(0.0);
  float rcf = max(float(uRingCount) - 1.0, 1.0);
  for (int i = 0; i < 10; i++) {
    if (i >= uRingCount) break;
    float fi = float(i);
    vec3 rc = mix(uColor, uColorTwo, fi / rcf);
    c = mix(c, rc, vec3(ring(p, pow(1.5, fi), i == 0 ? 0.0 : 0.2 * fi, px)));
  }
  c *= smoothstep(uGlobeRadius - px * 2.0, uGlobeRadius + px * 2.0, length(p));
  c *= 1.0 + uBurst * 1.8;
  float n = fract(sin(dot(gl_FragCoord.xy + uTime * 100.0, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) * uNoiseAmount;
  gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)) * uOpacity);
}
`;

function MagicRings(){
  const mountRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const mount=mountRef.current;
    if(!mount) return;
    let renderer:WebGLRenderer;
    try{
      renderer=new WebGLRenderer({alpha:true,antialias:true});
    }catch{
      return;
    }
    renderer.setClearColor(0x000000,0);
    mount.appendChild(renderer.domElement);
    const uniforms={
      uTime:{value:0},
      uAttenuation:{value:10},
      uResolution:{value:new Vector2()},
      uGlobeRadius:{value:0.19},
      uColor:{value:new Color("#ffffff")},
      uColorTwo:{value:new Color("#cfd4dc")},
      uLineThickness:{value:2},
      uBaseRadius:{value:0.19},
      uRadiusStep:{value:0.1},
      uScaleRate:{value:0.28},
      uRingCount:{value:6},
      uOpacity:{value:1},
      uNoiseAmount:{value:0.08},
      uFadeIn:{value:0.7},
      uFadeOut:{value:0.5},
      uBurst:{value:1},
    };
    const scene=new Scene();
    const camera=new OrthographicCamera(-0.5,0.5,0.5,-0.5,0.1,10);
    camera.position.z=1;
    const geometry=new PlaneGeometry(1,1);
    const material=new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent:true,
      depthWrite:false,
    });
    scene.add(new Mesh(geometry,material));

    const resize=()=>{
      renderer.setPixelRatio(Math.min(window.devicePixelRatio,2)*0.5);
      renderer.setSize(mount.clientWidth,mount.clientHeight);
      renderer.getDrawingBufferSize(uniforms.uResolution.value);
      const stage=mount.parentElement;
      if(!stage) return;
      const radius=stage.clientHeight/(2*Math.tan((25*Math.PI)/180)*Math.sqrt(8));
      const normalized=radius/Math.min(mount.clientWidth,mount.clientHeight);
      uniforms.uBaseRadius.value=normalized;
      uniforms.uGlobeRadius.value=normalized;
    };
    resize();
    const observer=new ResizeObserver(resize);
    observer.observe(mount);
    let frame=0;
    const startedAt=performance.now();
    const endTime=4.45;
    const animate=(now:number)=>{
      const elapsed=(now-startedAt)/1000;
      uniforms.uTime.value=elapsed*1.4;
      uniforms.uBurst.value=Math.exp(-elapsed*5);
      uniforms.uNoiseAmount.value=0.08*Math.max(0,1-uniforms.uTime.value/endTime);
      renderer.render(scene,camera);
      if(uniforms.uTime.value<endTime) frame=requestAnimationFrame(animate);
    };
    frame=requestAnimationFrame(animate);
    return ()=>{
      cancelAnimationFrame(frame);
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  },[]);
  return <div ref={mountRef} className="tr-entry-rings" aria-hidden="true"/>;
}

function MatrixWash({onComplete}:{onComplete:()=>void}){
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const completeRef=useRef(onComplete);
  completeRef.current=onComplete;

  useEffect(()=>{
    const canvas=canvasRef.current;
    const ctx=canvas?.getContext("2d");
    if(!canvas||!ctx) {
      completeRef.current();
      return;
    }
    const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%^&*()";
    const fontSize=14;
    const colors=["#00f0ff","#00ff88","#a855f7","#ffb800"];
    let drops:number[]=[];
    let columnColors:string[]=[];
    let animationId=0;

    const resize=()=>{
      const dpr=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.floor(window.innerWidth*dpr);
      canvas.height=Math.floor(window.innerHeight*dpr);
      canvas.style.width=`${window.innerWidth}px`;
      canvas.style.height=`${window.innerHeight}px`;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const columns=Math.ceil(window.innerWidth/fontSize);
      drops=Array.from({length:columns},()=>Math.floor(Math.random()*18));
      columnColors=Array.from({length:columns},()=>colors[Math.floor(Math.random()*colors.length)]!);
    };
    resize();
    window.addEventListener("resize",resize);

    const draw=()=>{
      ctx.fillStyle="rgba(4,4,7,0.09)";
      ctx.fillRect(0,0,window.innerWidth,window.innerHeight);
      ctx.font=`${fontSize}px ui-monospace,SFMono-Regular,Menlo,monospace`;
      for(let i=0;i<drops.length;i+=1){
        const char=chars[Math.floor(Math.random()*chars.length)]!;
        ctx.fillStyle=columnColors[i]!;
        ctx.fillText(char,i*fontSize,drops[i]!*fontSize);
        if(drops[i]!*fontSize>window.innerHeight&&Math.random()>0.975) drops[i]=0;
        drops[i]=(drops[i]??0)+1;
      }
      animationId=requestAnimationFrame(draw);
    };
    draw();
    const timer=window.setTimeout(()=>completeRef.current(),2450);
    return ()=>{
      window.clearTimeout(timer);
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize",resize);
    };
  },[]);

  return (
    <div className="tr-matrix-wash" aria-hidden="true">
      <canvas ref={canvasRef}/>
      <div className="tr-matrix-scanline"/>
    </div>
  );
}

export function LandingExperience({onComplete}:{onComplete:()=>void}){
  const [entering,setEntering]=useState(false);
  const [reducedMotion,setReducedMotion]=useState(
    ()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(()=>{
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    const change=()=>setReducedMotion(media.matches);
    media.addEventListener("change",change);
    return ()=>media.removeEventListener("change",change);
  },[]);

  const enter=()=>{
    if(entering) return;
    if(reducedMotion){
      onComplete();
      return;
    }
    setEntering(true);
  };

  return (
    <>
      <section className={`tr-entry ${entering?"is-entering":""}`}>
        <div className="tr-starfield tr-starfield-a" aria-hidden="true"/>
        <div className="tr-starfield tr-starfield-b" aria-hidden="true"/>
        <header className="tr-entry-brand">
          <div className="tr-entry-kicker">GLOBAL MARKET INTELLIGENCE</div>
          <h1>TRADERS RECEIPTS APP</h1>
        </header>
        <div className="tr-globe-zone">
          <div
            className="tr-globe-stage"
            role="button"
            tabIndex={0}
            aria-label="Enter Traders Receipts App"
            onClick={enter}
            onKeyDown={(event)=>{
              if(event.key==="Enter"||event.key===" "){
                event.preventDefault();
                enter();
              }
            }}
          >
            {entering&&<MagicRings/>}
            <LandingGlobe paused={entering} reducedMotion={reducedMotion}/>
          </div>
        </div>
        <button className="tr-enter-button" onClick={enter} disabled={entering}>
          ENTER SYSTEM <span aria-hidden="true">→</span>
        </button>
      </section>
      {entering&&<MatrixWash onComplete={onComplete}/>}
    </>
  );
}
