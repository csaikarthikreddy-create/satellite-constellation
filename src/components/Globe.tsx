"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { CONSTELLATION_COLORS } from "@/lib/constellation";
import type { Constellation, SatellitePosition } from "@/lib/types";

const EARTH_RADIUS = 1;
const EARTH_TEXTURE =
  "https://cdn.jsdelivr.net/npm/three-globe@2/example/img/earth-blue-marble.jpg";
const NIGHT_TEXTURE =
  "https://cdn.jsdelivr.net/npm/three-globe@2/example/img/earth-night.jpg";

interface GlobeProps {
  satellites: SatellitePosition[];
  selectedNoradId: number | null;
  onSelect: (noradId: number) => void;
}

interface GlobeRuntime {
  noradIds: number[];
  satelliteGeometry: THREE.BufferGeometry;
  glowGeometry: THREE.BufferGeometry;
  earthMaterial: THREE.ShaderMaterial;
  updateSatellites: (satellites: SatellitePosition[], selectedNoradId: number | null) => void;
}

function latLonAltToVector3(
  latitude: number,
  longitude: number,
  altitudeKm: number,
): THREE.Vector3 {
  const latRad = (latitude * Math.PI) / 180;
  const lonRad = (longitude * Math.PI) / 180;
  const radius = EARTH_RADIUS + altitudeKm / 6371;

  return new THREE.Vector3(
    radius * Math.cos(latRad) * Math.sin(lonRad),
    radius * Math.sin(latRad),
    radius * Math.cos(latRad) * Math.cos(lonRad),
  );
}

function getSunDirection(date: Date): THREE.Vector3 {
  const dayOfYear =
    (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) -
      Date.UTC(date.getUTCFullYear(), 0, 0)) /
    86400000;
  const declination =
    ((23.44 * Math.PI) / 180) *
    Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60;
  const hourAngle = ((utcHours - 12) * 15 * Math.PI) / 180;

  return new THREE.Vector3(
    Math.cos(declination) * Math.cos(hourAngle),
    Math.sin(declination),
    Math.cos(declination) * Math.sin(hourAngle),
  ).normalize();
}

function buildSatelliteBuffers(
  satellites: SatellitePosition[],
  selectedNoradId: number | null,
  noradIds: number[],
) {
  const positions = new Float32Array(satellites.length * 3);
  const colors = new Float32Array(satellites.length * 3);
  noradIds.length = 0;

  satellites.forEach((satellite, index) => {
    const vector = latLonAltToVector3(
      satellite.latitude,
      satellite.longitude,
      satellite.altitudeKm,
    );
    positions[index * 3] = vector.x;
    positions[index * 3 + 1] = vector.y;
    positions[index * 3 + 2] = vector.z;

    const hex = CONSTELLATION_COLORS[satellite.constellation as Constellation];
    const color = new THREE.Color(hex);
    if (selectedNoradId === satellite.noradId) {
      color.multiplyScalar(2.2);
    }
    colors[index * 3] = color.r;
    colors[index * 3 + 1] = color.g;
    colors[index * 3 + 2] = color.b;
    noradIds.push(satellite.noradId);
  });

  return { positions, colors };
}

export function Globe({ satellites, selectedNoradId, onSelect }: GlobeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<GlobeRuntime | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100,
    );
    camera.position.set(0, 0.4, 2.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 1.4;
    controls.maxDistance = 6;

    const loader = new THREE.TextureLoader();
    const dayTexture = loader.load(EARTH_TEXTURE);
    const nightTexture = loader.load(NIGHT_TEXTURE);
    dayTexture.colorSpace = THREE.SRGBColorSpace;
    nightTexture.colorSpace = THREE.SRGBColorSpace;

    const earthMaterial = new THREE.ShaderMaterial({
      uniforms: {
        dayTexture: { value: dayTexture },
        nightTexture: { value: nightTexture },
        sunDirection: { value: getSunDirection(new Date()) },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        void main() {
          vUv = uv;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D dayTexture;
        uniform sampler2D nightTexture;
        uniform vec3 sunDirection;
        varying vec2 vUv;
        varying vec3 vNormal;
        void main() {
          float intensity = dot(normalize(vNormal), normalize(sunDirection));
          vec3 dayColor = texture2D(dayTexture, vUv).rgb;
          vec3 nightColor = texture2D(nightTexture, vUv).rgb * 1.35;
          float blend = smoothstep(-0.15, 0.25, intensity);
          vec3 color = mix(nightColor, dayColor, blend);
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });

    scene.add(
      new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS, 64, 64), earthMaterial),
    );
    scene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(EARTH_RADIUS * 1.015, 64, 64),
        new THREE.MeshBasicMaterial({
          color: 0x4da6ff,
          transparent: true,
          opacity: 0.08,
          side: THREE.BackSide,
        }),
      ),
    );

    const starsGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(1200 * 3);
    for (let i = 0; i < 1200; i += 1) {
      const radius = 20 + Math.random() * 20;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      starPositions[i * 3 + 2] = radius * Math.cos(phi);
    }
    starsGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    scene.add(
      new THREE.Points(
        starsGeometry,
        new THREE.PointsMaterial({ color: 0xffffff, size: 0.03, sizeAttenuation: true }),
      ),
    );

    const satelliteGeometry = new THREE.BufferGeometry();
    const satellitePoints = new THREE.Points(
      satelliteGeometry,
      new THREE.PointsMaterial({
        size: 0.022,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.95,
        vertexColors: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    scene.add(satellitePoints);

    const glowGeometry = new THREE.BufferGeometry();
    scene.add(
      new THREE.Points(
        glowGeometry,
        new THREE.PointsMaterial({
          size: 0.045,
          sizeAttenuation: true,
          transparent: true,
          opacity: 0.35,
          vertexColors: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );

    const noradIds: number[] = [];
    const runtime: GlobeRuntime = {
      noradIds,
      satelliteGeometry,
      glowGeometry,
      earthMaterial,
      updateSatellites(nextSatellites, nextSelectedNoradId) {
        const { positions, colors } = buildSatelliteBuffers(
          nextSatellites,
          nextSelectedNoradId,
          noradIds,
        );
        satelliteGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        satelliteGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        glowGeometry.setAttribute("position", new THREE.BufferAttribute(positions.slice(), 3));
        glowGeometry.setAttribute("color", new THREE.BufferAttribute(colors.slice(), 3));
        satelliteGeometry.computeBoundingSphere();
      },
    };
    runtimeRef.current = runtime;
    runtime.updateSatellites(satellites, selectedNoradId);

    const raycaster = new THREE.Raycaster();
    raycaster.params.Points = { threshold: 0.03 };
    const pointer = new THREE.Vector2();

    function handlePointerDown(event: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(satellitePoints);
      if (hits[0]?.index !== undefined) {
        const noradId = noradIds[hits[0].index];
        if (noradId) onSelectRef.current(noradId);
      }
    }

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);

    let frameId = 0;
    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      earthMaterial.uniforms.sunDirection.value.copy(getSunDirection(new Date()));
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    });
    resizeObserver.observe(container);

    return () => {
      runtimeRef.current = null;
      window.cancelAnimationFrame(frameId);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      resizeObserver.disconnect();
      container.removeChild(renderer.domElement);
      renderer.dispose();
      earthMaterial.dispose();
      satelliteGeometry.dispose();
      glowGeometry.dispose();
      dayTexture.dispose();
      nightTexture.dispose();
    };
  }, []);

  useEffect(() => {
    runtimeRef.current?.updateSatellites(satellites, selectedNoradId);
  }, [satellites, selectedNoradId]);

  return <div className="h-full w-full" ref={containerRef} />;
}
