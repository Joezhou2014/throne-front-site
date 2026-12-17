'use strict';
/* Rough WC3-style asset loader for the first tower replacement pass. */
TD.ASSETS = (function () {
  const images = {};
  const iconKeys = [
    'guard', 'cannon', 'arcane', 'frost', 'storm', 'dalaran', 'boulder', 'flame', 'energy', 'death', 'farm', 'castle', 'townhall'
  ];
  const defs = {
    guardTower: 'assets/guard-tower.png',
    guardIcon: 'assets/guard-icon.png'
  };
  ['cannon', 'arcane', 'farm', 'castle', 'townhall', 'storm', 'frost', 'dalaran', 'boulder', 'flame', 'energy', 'death'].forEach(function (key) {
    defs['building:' + key] = 'assets/building-' + key + '.png';
  });
  ['boulder', 'flame'].forEach(function (key) {
    defs['projectile:' + key] = 'assets/projectile-' + key + '.png';
  });
  ['frost-nova', 'flame-strike', 'shockwave', 'death-coil', 'mana-burn', 'forked-lightning', 'lightning-bolt'].forEach(function (key) {
    defs['effect:' + key] = 'assets/effect-' + key + '.png';
  });
  iconKeys.forEach(function (key) {
    defs['icon:' + key] = 'assets/wc3-icons/' + key + '.png';
  });
  ['grass', 'dirt', 'plaza', 'treeskin', 'rockskin'].forEach(function (key) {
    defs['terrain:' + key] = 'assets/wc3-terrain-' + key + '.png';
  });
  ['clouds', 'rain', 'snow', 'lightning', 'sunray'].forEach(function (key) {
    defs['weather:' + key] = 'assets/wc3-weather-' + key + '.png';
  });
  ['tree0', 'tree1', 'tree2', 'tree3', 'rock0', 'rock1', 'rock2', 'rock3'].forEach(function (key) {
    defs['env:' + key] = 'assets/wc3-' + key + '.png';
  });
  TD.WC3_ENEMY_ORDER.forEach(function (key) {
    const assetKey = TD.WC3_ENEMIES[key].assetKey || key;
    defs['unit:' + key] = 'assets/unit-' + assetKey + '.png';
    defs['anim:' + key] = 'assets/anim-' + assetKey + '.png';
    defs['icon:' + key] = 'assets/unit-' + assetKey + '.png';
  });

  function loadImage(key, src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () {
        images[key] = img;
        resolve(img);
      };
      img.onerror = function () {
        console.warn('asset load failed: ' + src);
        reject(new Error(src));
      };
      img.src = src;
    });
  }

  let atlasImage = null;
  const atlasBitmaps = {};
  let starterAtlasImage = null;
  const starterBitmaps = {};

  function isGitHubPagesHost() {
    return typeof location === 'object' && !!location.hostname && location.hostname.endsWith('github.io');
  }
  function imagePromise(src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error(src)); };
      img.src = src;
    });
  }
  function loadPreferredImage(meta) {
    const urls = [];
    if (isGitHubPagesHost() && meta.cdnImage) {
      urls.push(meta.cdnImage);
      if (meta.gcoreImage) urls.push(meta.gcoreImage);
    }
    urls.push(meta.image);
    return new Promise(function (resolve, reject) {
      let remaining = urls.length;
      if (!remaining) { reject(new Error('No image source')); return; }
      urls.forEach(function (src) {
        imagePromise(src).then(resolve).catch(function () {
          remaining--;
          if (!remaining) reject(new Error('All image sources failed'));
        });
      });
    });
  }
  function loadAtlasImage() {
    if (!TD.ASSET_ATLAS) return Promise.resolve(null);
    if (atlasImage) return Promise.resolve(atlasImage);
    return loadPreferredImage(TD.ASSET_ATLAS).then(function (img) {
      atlasImage = img;
      return img;
    }).catch(function () { return null; });
  }
  function loadFromAtlas(key, src) {
    const region = TD.ASSET_ATLAS && TD.ASSET_ATLAS.regions[src];
    if (!region || !atlasImage) return loadImage(key, src);
    if (atlasBitmaps[src]) {
      images[key] = atlasBitmaps[src];
      return Promise.resolve(atlasBitmaps[src]);
    }
    const c = document.createElement('canvas');
    c.width = region.w; c.height = region.h;
    const g = c.getContext('2d');
    g.drawImage(atlasImage, region.x, region.y, region.w, region.h, 0, 0, region.w, region.h);
    atlasBitmaps[src] = c;
    images[key] = c;
    return Promise.resolve(c);
  }

  /* Fast-start atlas: only the original art needed by the map screen and early waves. */
  function loadStarterAtlasImage() {
    if (!TD.ASSET_STARTER_ATLAS) return Promise.resolve(null);
    if (starterAtlasImage) return Promise.resolve(starterAtlasImage);
    return loadPreferredImage(TD.ASSET_STARTER_ATLAS).then(function (img) {
      starterAtlasImage = img;
      return img;
    }).catch(function () { return null; });
  }
  function loadFromStarterAtlas(key, src) {
    const region = TD.ASSET_STARTER_ATLAS.regions[src];
    if (!region || !starterAtlasImage) return Promise.resolve(null);
    if (starterBitmaps[src]) {
      images[key] = starterBitmaps[src];
      return Promise.resolve(starterBitmaps[src]);
    }
    const c = document.createElement('canvas');
    c.width = region.w; c.height = region.h;
    const g = c.getContext('2d');
    g.drawImage(starterAtlasImage, region.x, region.y, region.w, region.h, 0, 0, region.w, region.h);
    starterBitmaps[src] = c;
    images[key] = c;
    return Promise.resolve(c);
  }

  const criticalKeys = Object.keys(defs).filter(function (key) { return key.indexOf('anim:') !== 0; });
  const deferredKeys = Object.keys(defs).filter(function (key) { return key.indexOf('anim:') === 0; });
  const starterKeys = criticalKeys.filter(function (key) {
    return !!(TD.ASSET_STARTER_ATLAS && TD.ASSET_STARTER_ATLAS.regions[defs[key]]);
  });

  function loadKeys(keys) {
    return Promise.all(keys.map(function (key) {
      return loadImage(key, defs[key]).catch(function () { images[key] = null; });
    }));
  }
  function loadAllCriticalFromAtlas() {
    return loadAtlasImage().then(function () {
      return Promise.all(criticalKeys.map(function (key) {
        return loadFromAtlas(key, defs[key]).catch(function () { images[key] = null; });
      }));
    });
  }
  function loadCritical() {
    return loadStarterAtlasImage().then(function (starter) {
      if (starter) {
        return Promise.all(starterKeys.map(function (key) {
          return loadFromStarterAtlas(key, defs[key]).catch(function () { images[key] = null; });
        }));
      }
      // If the fast-start atlas is unavailable, keep the old robust full-atlas gate.
      return loadAllCriticalFromAtlas();
    });
  }
  function loadRemaining() {
    return loadAllCriticalFromAtlas().then(function () { return loadKeys(deferredKeys); });
  }
    function load() { return loadKeys(Object.keys(defs)); }

  /* 粗替换：画一个接近 WC3 箭塔投射物的短箭。 */
  function arrowSprite() {
    const c = document.createElement('canvas');
    c.width = 34;
    c.height = 12;
    const g = c.getContext('2d');
    g.translate(3, 6);
    g.strokeStyle = '#241608';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-3, 0);
    g.lineTo(20, 0);
    g.stroke();
    g.fillStyle = '#d9dce0';
    g.beginPath();
    g.moveTo(22, -3.5);
    g.lineTo(29, 0);
    g.lineTo(22, 3.5);
    g.closePath();
    g.fill();
    g.strokeStyle = '#d8d2c0';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-4, -4);
    g.moveTo(0, 0);
    g.lineTo(-4, 4);
    g.stroke();
    return c;
  }

  return {
    images: images,
    load: load,
    loadCritical: loadCritical,
    loadRemaining: loadRemaining,
    arrowSprite: arrowSprite(),
    get: function (key) { return images[key] || null; },
    getIcon: function (key) { return images['icon:' + key] || images[key] || null; },
    getBuilding: function (key) { return images['building:' + key] || null; },
    getUnit: function (key) { return images['unit:' + key] || null; },
    getAnim: function (key) { return images['anim:' + key] || null; },
    getTerrain: function (key) { return images['terrain:' + key] || null; },
    getEnvironment: function (key) { return images['env:' + key] || null; },
    getWeather: function (key) { return images['weather:' + key] || null; }
  };
})();
