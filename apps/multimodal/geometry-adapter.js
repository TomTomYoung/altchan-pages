'use strict';

// Clone at both boundaries. Keep arbitrary Project fields outside editable handles.
function copyData(value) {
  return JSON.parse(JSON.stringify(value));
}

function geometryToCanvasState(geometry) {
  const { camera, objects, guides, ...extra } = copyData(geometry);
  const entities = objects.map(obj => ({
    id: obj.id, kind: obj.type, meta: { ...obj, characterId: obj.refId }
  }));
  for (const guide of guides) {
    entities.push({ id: guide.id, kind: 'guide', meta: { ...guide, guideType: guide.type } });
  }
  return { camera, entities, extra };
}

function canvasStateToGeometry(state) {
  const { camera, entities, extra } = copyData(state);
  const objects = [], guides = [];
  for (const { id, kind, meta } of entities) {
    if (kind === 'guide') {
      const { guideType, ...guide } = meta;
      guides.push({ ...guide, id, type: guideType || 'custom' });
    } else {
      const { characterId, ...obj } = meta;
      if (characterId !== undefined) obj.refId = characterId;
      objects.push({ ...obj, id, type: kind });
    }
  }
  return { ...extra, camera, objects, guides };
}
