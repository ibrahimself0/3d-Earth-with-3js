import * as THREE from "three";
import {OrbitControls} from "jsm/controls/OrbitControls.js";

export default function getStarfield({ numStars = 1000 } = {}) {
  function randomSpherePoint() {
    const radius = Math.random() * 25 + 25;
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    let x = radius * Math.sin(phi) * Math.cos(theta);
    let y = radius * Math.sin(phi) * Math.sin(theta);
    let z = radius * Math.cos(phi);
    const rate = Math.random() * 0.005;
    const prob = Math.random();
    const light = Math.random();
    function update(t) {
      const lightness = prob > 0.9 ? light + Math.sin(t * rate) * 1 : light;
      return lightness;
    }
    return {
      pos: new THREE.Vector3(x, y, z),
      update,
      minDist: radius,
    };
  }
  const verts = [];
  const colors = [];
  const positions = [];
  let col;
  for (let i = 0; i < numStars; i += 1) {
    let p = randomSpherePoint();
    const { pos } = p;
    positions.push(p);
    col = new THREE.Color().setHSL(0.6, 0.2, Math.random());
    verts.push(pos.x, pos.y, pos.z);
    colors.push(col.r, col.g, col.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.2,
    vertexColors: true,
    map: new THREE.TextureLoader().load(
      "circle.png"
    ),
  });

  const points = new THREE.Points(geo, mat);

  function update(t) {
    points.rotation.y -= 0.0002;
    let col;
    const colors = [];
    for (let i = 0; i < numStars; i += 1) {
      const p = positions[i];
      const { update } = p;
      let bright = update(t);
      col = new THREE.Color().setHSL(0.6, 0.2, bright);
      colors.push(col.r, col.g, col.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.attributes.color.needsUpdate = true;
  }
    


  points.userData = { update };
  return points;
}

function getFresnelMat({rimHex = 0x0088ff, facingHex = 0x000000} = {}) {
  const uniforms = {
    color1: { value: new THREE.Color(rimHex) },
    color2: { value: new THREE.Color(facingHex) },
    fresnelBias: { value: 0.1 },
    fresnelScale: { value: 1.0 },
    fresnelPower: { value: 4.0 },
  };
  const vs = `
  uniform float fresnelBias;
  uniform float fresnelScale;
  uniform float fresnelPower;
  
  varying float vReflectionFactor;
  
  void main() {
    vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
    vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
  
    vec3 worldNormal = normalize( mat3( modelMatrix[0].xyz, modelMatrix[1].xyz, modelMatrix[2].xyz ) * normal );
  
    vec3 I = worldPosition.xyz - cameraPosition;
  
    vReflectionFactor = fresnelBias + fresnelScale * pow( 1.0 + dot( normalize( I ), worldNormal ), fresnelPower );
  
    gl_Position = projectionMatrix * mvPosition;
  }
  `;
  const fs = `
  uniform vec3 color1;
  uniform vec3 color2;
  
  varying float vReflectionFactor;
  
  void main() {
    float f = clamp( vReflectionFactor, 0.0, 1.0 );
    gl_FragColor = vec4(mix(color2, color1, vec3(f)), f);
  }
  `;
  const fresnelMat = new THREE.ShaderMaterial({
    uniforms: uniforms,
    vertexShader: vs,
    fragmentShader: fs,
    transparent: true,
    blending: THREE.AdditiveBlending,
    // wireframe: true,
  });
  return fresnelMat;
}


const w = window.innerWidth;
const h = window.innerHeight;
const renderer = new THREE.WebGLRenderer({antialias:true})
renderer.setSize(w,h);
document.body.appendChild(renderer.domElement);

const fov = 100;
const aspect = w/h;
const  near =0.1;
const far = 100;
const camera = new THREE.PerspectiveCamera(fov,aspect,near,far);
camera.position.z = 2;

const scene = new THREE.Scene();
const controls = new OrbitControls(camera,renderer.domElement);
const loader = new THREE.TextureLoader();
const sunLight = new THREE.DirectionalLight(0xffffff, 4);
sunLight.position.set(-2,0.5,1);

const geo = new THREE.IcosahedronGeometry(1.0,12);
const mat = new THREE.MeshStandardMaterial({
    map:loader.load("earth-map-5k.jpg")
});
const earthMesh = new THREE.Mesh(geo,mat);
const earthGroup = new THREE.Group(); 
earthGroup.rotation.z = -23.4 * Math.PI/180;

const lightMat = new THREE.MeshBasicMaterial({
    map:loader.load("earth-nightmap-4k.jpg"),
    //FinalColor = BaseColor + LightColor
    blending:THREE.AdditiveBlending
});
const lightMesh = new THREE.Mesh(geo,lightMat)

const cloudMat = new THREE.MeshBasicMaterial({
    map:loader.load("earth-clouds-4k.jpg"),
    //FinalColor = BaseColor + LightColor
    transparent: true,
    opacity: 0.6
});
const cloudMesh = new THREE.Mesh(geo,cloudMat);
cloudMesh.scale.setScalar(1.01);

const fresnelMat = new getFresnelMat();
const glowMesh = new THREE.Mesh(geo,fresnelMat);
glowMesh.scale.setScalar(1.01);

earthGroup.add(earthMesh);
earthGroup.add(lightMesh);
earthGroup.add(cloudMesh);
earthGroup.add(glowMesh);

const stars = getStarfield();


scene.add(stars);
scene.add(earthGroup);
scene.add(sunLight);


function animate(t = 0){
    requestAnimationFrame(animate);
    earthMesh.rotation.y += 0.001;
    lightMesh.rotation.y +=  0.001;
    cloudMesh.rotation.y +=  0.0013;
    glowMesh.rotation.y +=  0.001;
    renderer.render(scene,camera);
}
animate();

