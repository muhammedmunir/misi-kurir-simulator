import { FUEL_STATIONS } from "@/vehicles/fuel-stations";

export function FuelStationMeshes() {
  return FUEL_STATIONS.map(({ name, position }) => (
    <group key={name} position={[position.x, 0, position.z]}>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[14, 0.04, 12]} />
        <meshStandardMaterial color="#545954" />
      </mesh>
      <mesh position={[0, 3.15, 0]}>
        <boxGeometry args={[10, 0.3, 7]} />
        <meshStandardMaterial color="#e3a849" />
      </mesh>
      {[-3.8, 3.8].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 1.5, 0]}>
            <boxGeometry args={[0.22, 3, 0.22]} />
            <meshStandardMaterial color="#e4ded2" />
          </mesh>
          <mesh position={[x < 0 ? 1.75 : -1.75, 0.65, 0]}>
            <boxGeometry args={[0.68, 1.3, 0.55]} />
            <meshStandardMaterial color="#f6b743" />
          </mesh>
          <mesh position={[x < 0 ? 1.75 : -1.75, 0.92, 0.28]}>
            <boxGeometry args={[0.44, 0.25, 0.025]} />
            <meshStandardMaterial color="#272e27" />
          </mesh>
        </group>
      ))}
    </group>
  ));
}
