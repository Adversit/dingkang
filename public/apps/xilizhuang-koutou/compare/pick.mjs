import { Raycaster, Vector3 } from 'three';

// Pick visible surfaces rather than the decorative tree canopy or the display plinth.
export function locate({ cam, scene, survey, ground }, x, y) {
  const ray = new Raycaster();
  ray.setFromCamera({ x, y }, cam);
  const layers = [];
  scene.traverseVisible(node => {
    if (node === ground || (node.isMesh && /^(公开路网|候选|Walls|Roofs|Review)/.test(node.name))) layers.push(node);
  });
  const [hit] = ray.intersectObjects(layers, false);
  if (!hit) return null;
  const { point } = hit;
  // Roof height is illustrative. The readout comes from the actual 30 m terrain mesh below it.
  const sample = hit.object === ground ? hit :
    new Raycaster(new Vector3(point.x, point.y + 1, point.z), new Vector3(0, -1, 0)).intersectObject(ground, false)[0];
  if (!sample) return null;
  return {
    point,
    x: survey.center[0] + point.x,
    z: survey.center[1] + point.z,
    elevation: survey.baseMetres + sample.point.y,
  };
}
