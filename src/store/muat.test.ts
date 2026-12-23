import { beforeEach, describe, expect, it } from "vitest";
import { maju, mulaMuat, siapMuat, useMuat } from "./muat";

const bahagian = () => useMuat.getState().bahagian;

describe("kemajuan memuat", () => {
  beforeEach(() => useMuat.setState({ siap: false, bahagian: 0 }));

  it("mengekalkan kemajuan pramuat apabila dunia dipasang", () => {
    maju(0.85);
    mulaMuat();
    expect(bahagian()).toBe(0.85);
    maju(0.4);
    expect(bahagian()).toBe(0.85);
  });

  it("bermula daripada kosong selepas dunia sebelumnya siap", () => {
    siapMuat();
    mulaMuat();
    expect(useMuat.getState()).toMatchObject({ siap: false, bahagian: 0 });
  });
});
