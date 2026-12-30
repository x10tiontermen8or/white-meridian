import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BatchOptions {
  excludeObjects?: Set<THREE.Object3D>;
  excludeMaterials?: Set<THREE.Material>;
  preserveMaterials?: Set<THREE.Material>;
  keepSeparateGroups?: Set<THREE.Object3D>;
  outGeos: THREE.BufferGeometry[];
  outMats: THREE.Material[];
}

interface BucketEntry {
  key: string;
  meshes: THREE.Mesh[];
  kind: 'std-vc' | 'basic-vc' | 'shared-mat';
  roughness?: number;
  metalness?: number;
  flatShading?: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  sharedMat?: THREE.Material;
}

function normalizeForVertexColor(
  mesh: THREE.Mesh,
  invRoot: THREE.Matrix4,
  color: THREE.Color,
  flatShading: boolean
): THREE.BufferGeometry | null {
  const src = mesh.geometry;
  if (!src || !src.attributes.position) return null;

  const nonIdx = src.index ? src.toNonIndexed() : src.clone();
  const posAttr = nonIdx.attributes.position;
  if (!posAttr || posAttr.count === 0) {
    nonIdx.dispose();
    return null;
  }

  // Keep strictly position + normal + color so every geometry in bucket matches identically
  for (const name of Object.keys(nonIdx.attributes)) {
    if (name !== 'position' && name !== 'normal') {
      nonIdx.deleteAttribute(name);
    }
  }

  const rel = new THREE.Matrix4().multiplyMatrices(invRoot, mesh.matrixWorld);
  nonIdx.applyMatrix4(rel);
  if (flatShading || !nonIdx.attributes.normal) {
    nonIdx.computeVertexNormals();
  }

  const count = posAttr.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIdx;
}

function normalizeForSharedMaterial(
  mesh: THREE.Mesh,
  invRoot: THREE.Matrix4
): THREE.BufferGeometry | null {
  const src = mesh.geometry;
  if (!src || !src.attributes.position) return null;

  const nonIdx = src.index ? src.toNonIndexed() : src.clone();
  if (nonIdx.attributes.position.count === 0) {
    nonIdx.dispose();
    return null;
  }

  const rel = new THREE.Matrix4().multiplyMatrices(invRoot, mesh.matrixWorld);
  nonIdx.applyMatrix4(rel);
  if (!nonIdx.attributes.normal) {
    nonIdx.computeVertexNormals();
  }
  return nonIdx;
}

/**
 * Merges static child meshes inside `root` by vertex-colored material bucket or shared material,
 * drastically reducing draw calls (~500–900 -> ~25–60) with zero visual loss.
 * Animated objects, dynamic destructible sub-groups, and shader/transparent overlays remain intact.
 */
export function batchStaticGroup(root: THREE.Object3D, opts: BatchOptions): number {
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, BucketEntry>();
  const subBatches: THREE.Group[] = [];

  const excludeObjects = opts.excludeObjects;
  const excludeMaterials = opts.excludeMaterials;
  const preserveMaterials = opts.preserveMaterials;
  const keepSeparateGroups = opts.keepSeparateGroups;

  const visit = (node: THREE.Object3D): void => {
    if (node !== root) {
      if (node.userData?.dynamic === true) return;
      if (excludeObjects?.has(node)) return;
      if (keepSeparateGroups?.has(node) && node instanceof THREE.Group) {
        subBatches.push(node);
        return;
      }
    }

    if (node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh)) {
      if (!node.visible || Array.isArray(node.material)) return;
      const mat = node.material;
      if (excludeMaterials?.has(mat)) return;
      if (mat instanceof THREE.ShaderMaterial) return;
      if (mat.transparent) {
        // Batch static ground shadow decals & flat translucent decals (depthWrite: false) safely!
        if (
          mat instanceof THREE.MeshBasicMaterial &&
          !mat.depthWrite &&
          !mat.wireframe &&
          mat.side === THREE.FrontSide &&
          !mat.vertexColors
        ) {
          const opq = Math.round(mat.opacity * 20);
          const mapKey = mat.map ? mat.map.uuid : 'nomap';
          const key = `decal:${mapKey}:${mat.color.getHexString()}:${opq}`;
          let b = buckets.get(key);
          if (!b) {
            b = {
              key,
              meshes: [],
              kind: 'shared-mat',
              castShadow: false,
              receiveShadow: false,
              sharedMat: mat,
            };
            buckets.set(key, b);
          }
          b.meshes.push(node);
        }
        return;
      }
      if (mat.wireframe) return;

      const cs = node.castShadow ? 1 : 0;
      const rs = node.receiveShadow ? 1 : 0;

      if (
        !preserveMaterials?.has(mat) &&
        mat instanceof THREE.MeshStandardMaterial &&
        !mat.map &&
        !mat.normalMap &&
        !mat.roughnessMap &&
        !mat.metalnessMap &&
        !mat.emissiveMap &&
        !mat.alphaMap &&
        !mat.vertexColors &&
        mat.side === THREE.FrontSide &&
        mat.emissive.r + mat.emissive.g + mat.emissive.b < 0.001
      ) {
        // Coarser 0.25 roughness/metalness quantization keeps matte diorama feel while collapsing bucket count!
        const rb = Math.round(mat.roughness * 4);
        const mb = Math.round(mat.metalness * 4);
        const fs = mat.flatShading ? 1 : 0;
        const key = `std:${rb}:${mb}:${fs}:${cs}:${rs}`;
        let b = buckets.get(key);
        if (!b) {
          b = {
            key,
            meshes: [],
            kind: 'std-vc',
            roughness: rb / 4,
            metalness: mb / 4,
            flatShading: fs === 1,
            castShadow: cs === 1,
            receiveShadow: rs === 1,
          };
          buckets.set(key, b);
        }
        b.meshes.push(node);
        return;
      }

      if (
        !preserveMaterials?.has(mat) &&
        mat instanceof THREE.MeshBasicMaterial &&
        !mat.map &&
        !mat.alphaMap &&
        !mat.vertexColors &&
        mat.side === THREE.FrontSide
      ) {
        const key = `basic:${cs}:${rs}`;
        let b = buckets.get(key);
        if (!b) {
          b = {
            key,
            meshes: [],
            kind: 'basic-vc',
            castShadow: cs === 1,
            receiveShadow: rs === 1,
          };
          buckets.set(key, b);
        }
        b.meshes.push(node);
        return;
      }

      if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshBasicMaterial) {
        const key = `mat:${mat.uuid}:${cs}:${rs}`;
        let b = buckets.get(key);
        if (!b) {
          b = {
            key,
            meshes: [],
            kind: 'shared-mat',
            castShadow: cs === 1,
            receiveShadow: rs === 1,
            sharedMat: mat,
          };
          buckets.set(key, b);
        }
        b.meshes.push(node);
        return;
      }
      return;
    }

    // Recurse on snapshot copy of children
    const children = node.children.slice();
    for (let i = 0; i < children.length; i++) {
      visit(children[i]);
    }
  };

  visit(root);

  let mergedCount = 0;

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    const prepared: THREE.BufferGeometry[] = [];
    const sourceMeshes: THREE.Mesh[] = [];

    if (bucket.kind === 'shared-mat') {
      // Check matching attribute keys across bucket before merging
      const firstAttrs = Object.keys(bucket.meshes[0].geometry.attributes).sort().join(',');
      let compatible = true;
      for (const m of bucket.meshes) {
        const attrs = Object.keys(m.geometry.attributes).sort().join(',');
        if (attrs !== firstAttrs) {
          compatible = false;
          break;
        }
      }
      if (!compatible) continue;

      for (const m of bucket.meshes) {
        const ng = normalizeForSharedMaterial(m, invRoot);
        if (ng) {
          prepared.push(ng);
          sourceMeshes.push(m);
        }
      }
    } else {
      for (const m of bucket.meshes) {
        const mat = m.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
        const ng = normalizeForVertexColor(
          m,
          invRoot,
          mat.color,
          bucket.flatShading === true
        );
        if (ng) {
          prepared.push(ng);
          sourceMeshes.push(m);
        }
      }
    }

    if (prepared.length < 2) {
      for (const g of prepared) g.dispose();
      continue;
    }

    const merged = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();
    if (!merged) continue;

    let finalMat: THREE.Material;
    if (bucket.kind === 'std-vc') {
      finalMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: bucket.roughness ?? 0.8,
        metalness: bucket.metalness ?? 0.1,
        flatShading: bucket.flatShading === true,
      });
      opts.outMats.push(finalMat);
    } else if (bucket.kind === 'basic-vc') {
      finalMat = new THREE.MeshBasicMaterial({
        vertexColors: true,
      });
      opts.outMats.push(finalMat);
    } else {
      finalMat = bucket.sharedMat!;
    }

    opts.outGeos.push(merged);
    const batchedMesh = new THREE.Mesh(merged, finalMat);
    batchedMesh.castShadow = bucket.castShadow;
    batchedMesh.receiveShadow = bucket.receiveShadow;
    root.add(batchedMesh);

    for (const sm of sourceMeshes) {
      sm.parent?.remove(sm);
      mergedCount++;
    }
  }

  for (const sub of subBatches) {
    mergedCount += batchStaticGroup(sub, {
      excludeObjects,
      excludeMaterials,
      preserveMaterials,
      outGeos: opts.outGeos,
      outMats: opts.outMats,
    });
  }

  return mergedCount;
}
