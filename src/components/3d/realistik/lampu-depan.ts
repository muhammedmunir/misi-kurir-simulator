import * as THREE from "three";

/**
 * Lampu hadapan kenderaan pemain, sentiasa ada di dunia dengan keamatan 0 ketika padam. Memasangnya hanya pada
 * waktu malam atau hujan mengubah bilangan lampu, lalu three menyusun semula semua shader dan permainan beku.
 */
export const lampuDepan = new THREE.SpotLight("#ffe9c9", 0, 42, 0.5, 0.8, 1.7);
lampuDepan.name = "vehicle-headlight";
