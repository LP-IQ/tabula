// Miniatura "de papelão" (standee) em .glb: a figura recortada numa placa fina, frente colorida e verso escuro.
// O nó raiz leva extras.tabulaStandee = true: o Tábula vira a placa para a câmera, como as imagens em pé.
// Uso: python3 recortar.py figura.png  (gera figura.webp, com o fundo removido)
//      node montar.mjs figura figura.webp <largura> <altura> figura.glb   (largura/altura da imagem em px)
// Precisa de: pip install rembg onnxruntime; npm i @gltf-transform/core @gltf-transform/extensions
import fs from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP, KHRMaterialsUnlit } from '@gltf-transform/extensions';

const [,, name, webp, w, hgt, out] = process.argv;
const W = Number(w), H = Number(hgt);
const doc = new Document();
const buf = doc.createBuffer();
const unlit = doc.createExtension(KHRMaterialsUnlit);
doc.createExtension(EXTTextureWebP).setRequired(true);
const tex = doc.createTexture(name).setImage(fs.readFileSync(webp)).setMimeType('image/webp').setURI(name + '.webp');

function quad(back) {
  const h = H, x = (W / H) / 2;   // altura 1, largura pela proporção da imagem
  const z = back ? -0.003 : 0.003;
  const pos = back
    ? [x, 0, z, -x, 0, z, -x, 1, z, x, 1, z]
    : [-x, 0, z, x, 0, z, x, 1, z, -x, 1, z];
  const uv = back ? [0, 1, 1, 1, 1, 0, 0, 0] : [0, 1, 1, 1, 1, 0, 0, 0];   // o verso mostra a silhueta espelhada
  const n = back ? [0, 0, -1] : [0, 0, 1];
  const nor = [...n, ...n, ...n, ...n];
  const acc = (arr, type, Ctor = Float32Array) => doc.createAccessor().setType(type).setArray(new Ctor(arr)).setBuffer(buf);
  const mat = doc.createMaterial(back ? 'verso' : 'frente')
    .setBaseColorTexture(tex).setAlphaMode('MASK').setAlphaCutoff(0.5).setDoubleSided(false)
    .setRoughnessFactor(1).setMetallicFactor(0)
    .setBaseColorFactor(back ? [0.32, 0.28, 0.25, 1] : [1, 1, 1, 1])
    .setExtension('KHR_materials_unlit', unlit.createUnlit());
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc(pos, 'VEC3')).setAttribute('NORMAL', acc(nor, 'VEC3')).setAttribute('TEXCOORD_0', acc(uv, 'VEC2'))
    .setIndices(acc([0, 1, 2, 0, 2, 3], 'SCALAR', Uint16Array)).setMaterial(mat);
  return doc.createMesh(back ? 'verso' : 'frente').addPrimitive(prim);
}
const root = doc.createNode(name).setExtras({ tabulaStandee: true });
root.addChild(doc.createNode('frente').setMesh(quad(false)));
root.addChild(doc.createNode('verso').setMesh(quad(true)));
doc.createScene(name).addChild(root);
await new NodeIO().registerExtensions([EXTTextureWebP, KHRMaterialsUnlit]).write(out, doc);
console.log('ok', out, fs.statSync(out).size);
