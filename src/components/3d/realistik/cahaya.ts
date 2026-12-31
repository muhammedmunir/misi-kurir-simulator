import * as THREE from "three";
import { potret } from "../player/kamera-bengkel";
import { TELEFON } from "../rupa";
import { muatTekstur, seragam } from "./bahan";
import { lampuDepan } from "./lampu-depan";
import type { Aras } from "./mutu";
import { type NamaLangit, type Suasana, arahCahaya } from "./waktu";

/**
 * Ubah shader global Three.js: kabus eksponen yang hangat ke arah matahari, dan dua lapis bayang matahari
 * (peta tajam di sekeliling pemain, peta luas untuk jarak jauh). Hanya dipasang apabila rupa baharu aktif,
 * sebelum sebarang bahan disusun.
 */
export function pasangShader() {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = "#ifdef USE_FOG\n varying vec3 vKabus;\n#endif";
  C.fog_vertex = "#ifdef USE_FOG\n vKabus = mvPosition.xyz;\n#endif";
  C.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; varying vec3 vKabus;
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #else
      uniform float fogNear; uniform float fogFar;
    #endif
  #endif`;
  C.fog_fragment = `#ifdef USE_FOG
    #ifdef FOG_EXP2
      float kabus = 1.0 - exp(-pow(length(vKabus) * fogDensity, 1.35));
    #else
      float kabus = smoothstep(fogNear, fogFar, length(vKabus));
    #endif
    vec3 warnaKabus = fogColor;
    #if defined( RE_Direct ) && NUM_DIR_LIGHTS > 0
      float keMatahari = max(dot(normalize(vKabus), directionalLights[0].direction), 0.0);
      warnaKabus += directionalLights[0].color * pow(keMatahari, 6.0) * 0.062;
    #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, warnaKabus, kabus);
  #endif`;

  // Arah cahaya kosong menjadi NaN pada GPU telefon: satu piksel hitam yang berkelip. Condongan kecil ini tidak kelihatan.
  for (const [nama, dari] of [
    ["normal_vertex", "normalize( transformedNormal )"],
    ["normal_fragment_begin", "normalize( vNormal )"],
  ] as const) {
    if (!C[nama].includes(dari)) throw new Error(`Arah cahaya Three.js tidak ditemui: ${nama}`);
    C[nama] = C[nama].replace(dari, dari.replace(" )", " + vec3( 0.0, 0.0, 1e-5 ) )"));
  }

  if (TELEFON) {
    // 17 sampel setiap piksel ialah kos terbesar pada GPU telefon; empat sampel yang diinterpolasi memberi tepi yang licin.
    const tapis =
      /shadow = \(\s+texture2DCompare\( shadowMap, shadowCoord\.xy \+ vec2\( dx0, dy0 \)[\s\S]*?\* \( 1\.0 \/ 17\.0 \);/;
    if (!tapis.test(C.shadowmap_pars_fragment)) throw new Error("Penapis bayang Three.js tidak ditemui");
    C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(
      tapis,
      `vec2 titik = shadowCoord.xy * shadowMapSize - 0.5;
      vec2 pecah = fract( titik );
      vec2 asas = ( floor( titik ) + 0.5 ) * texelSize;
      shadow = mix(
        mix( texture2DCompare( shadowMap, asas, shadowCoord.z ), texture2DCompare( shadowMap, asas + vec2( texelSize.x, 0.0 ), shadowCoord.z ), pecah.x ),
        mix( texture2DCompare( shadowMap, asas + vec2( 0.0, texelSize.y ), shadowCoord.z ), texture2DCompare( shadowMap, asas + texelSize, shadowCoord.z ), pecah.x ),
        pecah.y );`,
    );
  }

  // Tiga lampu jalan dan lampu depan kekal dalam adegan supaya shader tidak disusun semula, tetapi padam sepanjang siang.
  // Three.js tetap mengira setiap satunya bagi setiap piksel; cahaya sifar dilangkau tanpa mengubah gambar.
  const kira =
    "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
  for (const [lampu, maklumat] of [
    ["pointLight", "getPointLightInfo( pointLight, geometryPosition, directLight );"],
    ["spotLight", "getSpotLightInfo( spotLight, geometryPosition, directLight );"],
  ]) {
    const mula = C.lights_fragment_begin.indexOf(maklumat);
    const tamat = C.lights_fragment_begin.indexOf(kira, mula);
    if (mula < 0 || tamat < 0) throw new Error(`Gelung lampu Three.js tidak ditemui: ${lampu}`);
    const isi = C.lights_fragment_begin.slice(mula, tamat);
    C.lights_fragment_begin = `${C.lights_fragment_begin.slice(0, mula)}if ( ${lampu}.color != vec3( 0.0 ) ) {
      ${isi}if ( directLight.color != vec3( 0.0 ) ) ${kira}
    }${C.lights_fragment_begin.slice(tamat + kira.length)}`;
  }

  const gelung = /#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_DIR_LIGHTS;[\s\S]*?#pragma unroll_loop_end/;
  if (!gelung.test(C.lights_fragment_begin)) throw new Error("Gelung cahaya berarah Three.js tidak ditemui");
  C.lights_fragment_begin = C.lights_fragment_begin.replace(
    gelung,
    `directionalLight = directionalLights[ 0 ];
    getDirectionalLightInfo( directionalLight, directLight );
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
      if ( receiveShadow ) {
        vec2 kd = abs( vDirectionalShadowCoord[ 0 ].xy - 0.5 );
        float luar = smoothstep( 0.42, 0.49, max( kd.x, kd.y ) );
        float bd = 1.0, bj = 1.0;
        directionalLightShadow = directionalLightShadows[ 0 ];
        if ( luar < 1.0 ) bd = getShadow( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, 1.0, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 0 ] );
        directionalLightShadow = directionalLightShadows[ 1 ];
        if ( luar > 0.0 ) bj = getShadow( directionalShadowMap[ 1 ], directionalLightShadow.shadowMapSize, 1.0, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ 1 ] );
        directLight.color *= mix( bd, bj, luar );
      }
    #endif
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );`,
  );
}

const NAMA: (NamaLangit | "mendung")[] = ["pagi", "siang", "petang", "malam", "mendung"];
/** Kedudukan mendatar matahari dalam setiap gambar, supaya awan yang bercahaya menghadap matahari permainan. */
const U_MATAHARI: Record<NamaLangit, number> = { pagi: 0.608, siang: 0.596, petang: 0.604, malam: 0.623 };

const WARNA_LANGIT = `
  uniform sampler2D petaA, petaB, petaMendung;
  uniform float putarA, putarB, campur, mendung, terang, siang, cakera, padatUfuk;
  uniform vec3 tinta, arah, sinar, kabus;
  vec3 baca(sampler2D p, float u, float v){
    // Kawasan licin dibaca daripada peta kabur dan dibintik: blok JPEG 8-bit tidak lagi menjadi jalur pada waktu malam.
    vec3 tajam = textureLod(p, vec2(u, v), 0.0).rgb, kabur = textureLod(p, vec2(u, v), 4.0).rgb;
    vec3 beza = abs(tajam - kabur);
    float bintik = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
    vec3 s = mix(kabur, tajam, smoothstep(0.012, 0.035, max(beza.r, max(beza.g, beza.b)))) + bintik * 0.004;
    s = pow(max(s, 0.0), vec3(2.2));
    return 2.0 * s / max(1.0 - s, vec3(0.02));
  }
  vec3 langit(vec3 d){
    float u = atan(d.z, d.x);
    // Peta memegang 1084 daripada 2048 baris; tampal ke bawah ufuk.
    float v = clamp(1.0 - (0.5 - asin(clamp(d.y, -0.04, 1.0)) / 3.14159265) * 2048.0 / 1084.0, 0.0, 1.0);
    vec3 c = mix(baca(petaA, (u + putarA) / 6.2831853 + 0.5, v), baca(petaB, (u + putarB) / 6.2831853 + 0.5, v), campur) * tinta * terang;
    vec3 m = baca(petaMendung, u / 6.2831853 + masaAwan, v) * vec3(0.92, 0.98, 1.06) * (0.03 + 0.42 * siang);
    c = mix(c, m, mendung);
    float s = max(dot(d, arah), 0.0);
    float buka = 1.0 - 0.94 * mendung;
    c *= mix(1.0, mix(0.72, 1.28, smoothstep(-0.4, 1.0, dot(d, arah))), siang);
    c += sinar * buka * (pow(s, 6.0) * 0.012 + pow(s, 48.0) * 0.06);
    c += sinar * buka * cakera * (pow(s, 900.0) * 1.1 + smoothstep(0.99985, 0.99992, s) * 6.0);
    float ufuk = 1.0 - smoothstep(-0.015 + 0.1 * mendung, 0.2 + 0.16 * mendung, d.y);
    vec3 jerebu = kabus + sinar * pow(s, 6.0) * 0.05 * buka;
    return mix(c, jerebu, ufuk * padatUfuk);
  }
`;

/** Lampu jalan; `warna` dan `kuat` (1 = lampu jalan biasa) untuk lampu limpah premis. */
export interface Tiang {
  x: number;
  z: number;
  rotY: number;
  warna?: string;
  kuat?: number;
}
const NATRIUM = "#ffb56b";

/** Peta yang lebih halus memerlukan jarak yang lebih kecil; jarak berlebihan memisahkan bayang daripada tapak kaki. */
const biasNormal = (saiz: number) => THREE.MathUtils.clamp(100 / saiz, 0.025, 0.08);

export class Cahaya {
  readonly kumpulan = new THREE.Group();
  readonly dekat = new THREE.DirectionalLight("#ffffff", 1);
  readonly jauh = new THREE.DirectionalLight("#ffffff", 0);
  private readonly hemisfera = new THREE.HemisphereLight("#ccd6e2", "#8a6a48", 0.3);
  private readonly peta: Record<string, THREE.Texture> = {};
  private readonly kubah: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private readonly adeganSekitar = new THREE.Scene();
  private readonly pmrem: THREE.PMREMGenerator;
  private sekitar: THREE.WebGLRenderTarget | null = null;
  private readonly kiub = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  private readonly kameraKiub = new THREE.CubeCamera(0.1, 20, this.kiub);
  private bayangSetiap = 1;
  private jauhSetiap = 4;
  private minitSekitar = Number.NaN;
  private mendungSekitar = 0;
  private bingkai = 0;
  private readonly lampu = [0, 1, 2].map(() => new THREE.PointLight(NATRIUM, 0, 17, 1.7));

  constructor(
    private readonly gl: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly tiang: readonly Tiang[],
  ) {
    for (const n of NAMA) {
      const t = muatTekstur(`aset/langit/langit-${n}.jpg`);
      t.colorSpace = THREE.NoColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      this.peta[n] = t;
    }
    const u = {
      petaA: { value: this.peta.pagi },
      petaB: { value: this.peta.pagi },
      petaMendung: { value: this.peta.mendung },
      putarA: { value: 0 },
      putarB: { value: 0 },
      campur: { value: 0 },
      mendung: { value: 0 },
      terang: { value: 1 },
      siang: { value: 1 },
      cakera: { value: 1 },
      padatUfuk: { value: 0.8 },
      masaAwan: { value: 0 },
      tinta: { value: new THREE.Vector3(1, 1, 1) },
      arah: { value: new THREE.Vector3(0, 1, 0) },
      sinar: { value: new THREE.Vector3() },
      kabus: { value: new THREE.Vector3() },
    };
    const bahan = (serpihan: string, bucu: string) =>
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: `varying vec3 vArah; void main(){ vArah = position; ${bucu} }`,
        fragmentShader: `uniform float masaAwan; varying vec3 vArah; ${WARNA_LANGIT} void main(){ vec3 d = normalize(vArah); ${serpihan} }`,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
    const bola = new THREE.SphereGeometry(900, 48, 24);
    this.kubah = new THREE.Mesh(
      bola,
      bahan(
        "gl_FragColor = vec4(min(langit(d), vec3(30.0)), 1.0);",
        "vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww;",
      ),
    );
    this.kubah.name = "langit";
    this.kubah.frustumCulled = false;
    this.kubah.renderOrder = -10;
    this.kubah.userData.noShadow = true;
    // Sekitar untuk pantulan dan cahaya tidak langsung: langit yang sama, dengan tanah di bahagian bawah.
    const sekitar = new THREE.Mesh(
      new THREE.SphereGeometry(10, 48, 24),
      bahan(
        `vec3 atas = langit(vec3(d.x, max(d.y, 0.0), d.z));
         // Mata menyesuaikan diri dengan langit biru; tanpa ini setiap bayang pada siang hari menjadi biru pekat.
         atas = mix(atas, vec3(dot(atas, vec3(0.2126, 0.7152, 0.0722))), 0.45 * siang);
         vec3 bawah = (kabus * 0.3 + sinar * max(arah.y, 0.0) * 0.045 * (1.0 - 0.9 * mendung)) * vec3(0.62, 0.55, 0.42);
         gl_FragColor = vec4(min(mix(bawah, atas, smoothstep(-0.12, 0.03, d.y)), vec3(12.0)), 1.0);`,
        "gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
      ),
    );
    this.adeganSekitar.add(sekitar);
    this.pmrem = new THREE.PMREMGenerator(gl);

    for (const [c, separuh, saiz] of [
      [this.dekat, 30, 4096],
      [this.jauh, 135, 2048],
    ] as const) {
      c.castShadow = true;
      c.shadow.mapSize.set(saiz, saiz);
      const k = c.shadow.camera;
      Object.assign(k, { left: -separuh, right: separuh, top: separuh, bottom: -separuh, near: 1, far: 420 });
      this.kumpulan.add(c, c.target);
    }
    this.dekat.shadow.bias = -0.0002;
    this.dekat.shadow.normalBias = biasNormal(4096);
    this.jauh.shadow.bias = -0.0004;
    this.jauh.shadow.normalBias = 0.35;
    this.dekat.shadow.autoUpdate = this.jauh.shadow.autoUpdate = false;
    for (const l of this.lampu) this.kumpulan.add(l);
    this.kumpulan.add(this.kubah, this.hemisfera, lampuDepan, lampuDepan.target);
  }

  /** Letak kamera bayang di hadapan pandangan dan jajarkan pada grid texel supaya tepi bayang tidak bergetar. */
  private jajar(c: THREE.DirectionalLight, pusat: THREE.Vector3, arah: THREE.Vector3) {
    const k = c.shadow.camera;
    const langkah = (k.right - k.left) / c.shadow.mapSize.x;
    const sisi = new THREE.Vector3(arah.z, 0, -arah.x).normalize();
    const atas = new THREE.Vector3().crossVectors(arah, sisi).normalize();
    const t = c.target.position.copy(pusat);
    for (const p of [sisi, atas]) {
      const d = t.dot(p);
      t.addScaledVector(p, Math.round(d / langkah) * langkah - d);
    }
    c.position.copy(t).addScaledVector(arah, 210);
    c.target.updateMatrixWorld();
    c.updateMatrixWorld();
  }

  kemas(
    s: Suasana,
    minit: number,
    kamera: THREE.Camera,
    pemain: { x: number; z: number },
    lampu: number,
    masa: number,
  ) {
    const arah = seragam.arahMatahari.value.set(...arahCahaya(minit));
    const u = this.kubah.material.uniforms;
    u.petaA.value = this.peta[s.langitA];
    u.petaB.value = this.peta[s.langitB];
    const azimut = Math.atan2(arah.z, arah.x);
    u.putarA.value = (U_MATAHARI[s.langitA] - 0.5) * Math.PI * 2 - azimut;
    u.putarB.value = (U_MATAHARI[s.langitB] - 0.5) * Math.PI * 2 - azimut;
    u.campur.value = s.langitA === s.langitB ? 0 : s.campur;
    u.mendung.value = s.mendung;
    u.terang.value = s.terang;
    u.siang.value = s.siang;
    u.masaAwan.value = masa * 0.0009;
    u.padatUfuk.value = 0.62 + 0.38 * s.mendung;
    u.tinta.value.set(...s.tinta);
    u.arah.value.copy(arah);
    u.kabus.value.set(...s.kabus);
    u.sinar.value.set(...s.matahari).multiplyScalar(s.kuat);

    this.dekat.color.setRGB(...s.matahari);
    this.dekat.intensity = s.kuat;
    seragam.warnaMatahari.value.copy(this.dekat.color).multiplyScalar(s.kuat);
    this.hemisfera.intensity = 0.42 - 0.1 * s.siang;
    const kabus = this.scene.fog as THREE.FogExp2;
    kabus.color.setRGB(...s.kabus);
    kabus.density = s.padat;
    this.gl.toneMappingExposure = s.dedah * potret.dedah;

    const pandang = kamera.getWorldDirection(new THREE.Vector3());
    const rata = Math.hypot(pandang.x, pandang.z) || 1;
    const ke = (jarak: number) =>
      new THREE.Vector3(pemain.x + (pandang.x / rata) * jarak, 0, pemain.z + (pandang.z / rata) * jarak);
    this.jajar(this.dekat, ke(15), arah);
    if (this.bingkai % this.bayangSetiap === 0) this.dekat.shadow.needsUpdate = true;
    // Peta jauh dikemas kini sekali-sekala; perbezaannya tidak kelihatan pada jarak itu.
    if (this.bingkai++ % this.jauhSetiap === 0) {
      this.jajar(this.jauh, ke(70), arah);
      this.jauh.shadow.needsUpdate = true;
    }

    if (lampu > 0) {
      const dekat = [...this.tiang]
        .map((t) => ({ t, d: (t.x - pemain.x) ** 2 + (t.z - pemain.z) ** 2 }))
        .sort((a, b) => a.d - b.d);
      this.lampu.forEach((l, i) => {
        const { t, d } = dekat[i];
        l.position.set(t.x - Math.sin(t.rotY) * 2, 5.6, t.z + Math.cos(t.rotY) * 2);
        l.color.set(t.warna ?? NATRIUM);
        l.intensity = 34 * (t.kuat ?? 1) * lampu * THREE.MathUtils.smoothstep(40 - Math.sqrt(d), 0, 16);
      });
    } else for (const l of this.lampu) l.intensity = 0;

    if (!(Math.abs(minit - this.minitSekitar) < 6) || Math.abs(s.mendung - this.mendungSekitar) > 0.12) {
      this.minitSekitar = minit;
      this.mendungSekitar = s.mendung;
      this.binaSekitar();
    }
  }

  binaSekitar() {
    const u = this.kubah.material.uniforms;
    u.cakera.value = 0;
    const [nada, bayang] = [this.gl.toneMapping, this.gl.shadowMap.enabled];
    this.gl.toneMapping = THREE.NoToneMapping;
    this.gl.shadowMap.enabled = false;
    this.kameraKiub.update(this.gl, this.adeganSekitar);
    // Sasaran yang sama diguna semula: `fromScene` menyusun semula satu shader dan menyentakkan permainan.
    this.sekitar = this.pmrem.fromCubemap(this.kiub.texture, this.sekitar);
    this.gl.toneMapping = nada;
    this.gl.shadowMap.enabled = bayang;
    u.cakera.value = 1;
    this.scene.environment = this.sekitar.texture;
    this.scene.environmentIntensity = 0.95;
  }

  /** Paksa kiraan semula apabila tekstur langit selesai dimuat. */
  segarkan() {
    this.minitSekitar = Number.NaN;
  }

  mutu({ bayang, bayangSetiap, jauhSetiap }: Aras) {
    this.bayangSetiap = bayangSetiap;
    this.jauhSetiap = jauhSetiap;
    if (this.dekat.shadow.mapSize.x === bayang) return;
    this.dekat.shadow.mapSize.set(bayang, bayang);
    this.dekat.shadow.normalBias = biasNormal(bayang);
    this.dekat.shadow.map?.dispose();
    this.dekat.shadow.map = null;
    this.dekat.shadow.needsUpdate = true;
  }

  buang() {
    this.sekitar?.dispose();
    this.kiub.dispose();
    this.pmrem.dispose();
    this.scene.environment = null;
    for (const t of Object.values(this.peta)) t.dispose();
    this.dekat.shadow.dispose();
    this.jauh.shadow.dispose();
  }
}
