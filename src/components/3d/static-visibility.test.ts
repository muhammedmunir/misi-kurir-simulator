import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshBasicMaterial } from "three";
import { expect, it } from "vitest";
import { restoreInstances } from "./static-visibility";

it("lot yang ditapis di luar pandangan kembali sebelum kesan dipasang semula", () => {
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 3);
  const matrices = [1, 2, 3].map((x) => new Matrix4().makeTranslation(x, 0, 0));
  const colors = [0xff0000, 0x00ff00, 0x0000ff].map((c) => new Color(c));
  // Kamera hanya nampak lot ketiga: ia dipadatkan ke slot pertama.
  mesh.setMatrixAt(0, matrices[2]);
  mesh.count = 1;
  restoreInstances(mesh, matrices, colors);
  expect(mesh.count).toBe(3);
  const m = new Matrix4();
  const c = new Color();
  for (let i = 0; i < 3; i++) {
    mesh.getMatrixAt(i, m);
    mesh.getColorAt(i, c);
    expect(m.elements[12]).toBe(i + 1);
    expect(c.getHex()).toBe(colors[i].getHex());
  }
});
