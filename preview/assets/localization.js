const RG={Tyria:'Zentraltyria',Maguuma:'Herz von Maguuma',Desert:'Path of Fire',Tundra:'Eisbrut-Saga',Jade:'End of Dragons',Cantha:'End of Dragons',Sky:'Secrets of the Obscure',Wild:'Janthir Wilds',Magic:'Visions of Eternity'};
const MOUNT_DE={raptor:'Raptor',springer:'Springer',skimmer:'Schweberochen',jackal:'Schakal',griffon:'Greif',roller_beetle:'Rollkäfer',warclaw:'Kriegsklaue',skyscale:'Himmelsschuppe',siege_turtle:'Belagerungs-Schildkröte'};
const mountName=m=>Object.prototype.hasOwnProperty.call(MOUNT_DE,m.id)?MOUNT_DE[m.id]:m.name;
function masteryRows(account,definitions){
  const progress=new Map(account.map(m=>[m.id,m.level]));
  return definitions.map(m=>({n:m.name,h:Math.max(0,Math.min(m.levels.length,(progress.get(m.id)??-1)+1)),t:m.levels.length,r:m.region||'',levels:m.levels.map(l=>({n:l.name||'',p:l.point_cost??0}))}));
}
const PR={Elementalist:'Elementarmagier',Ranger:'Waldläufer',Warrior:'Krieger',Guardian:'Wächter',Thief:'Dieb',Engineer:'Ingenieur',Necromancer:'Nekromant',Mesmer:'Mesmer',Revenant:'Widergänger'};
const WT={Scepter:'Zepter',Warhorn:'Kriegshorn',Longbow:'Langbogen',Shortbow:'Kurzbogen',Hammer:'Hammer',Spear:'Speer',Sword:'Schwert',Greatsword:'Großschwert',Axe:'Axt',Dagger:'Dolch',Mace:'Streitkolben',Pistol:'Pistole',Rifle:'Gewehr',Shield:'Schild',Staff:'Stab',Focus:'Fokus',Torch:'Fackel'};
const SL={Helm:'Helm',Shoulders:'Schulter',Coat:'Brust',Gloves:'Handschuhe',Leggings:'Beine',Boots:'Schuhe',WeaponA1:'Waffe A Haupt',WeaponA2:'Waffe A Neben',WeaponB1:'Waffe B Haupt',WeaponB2:'Waffe B Neben',Backpack:'Rücken',Accessory1:'Schmuck 1',Accessory2:'Schmuck 2',Amulet:'Amulett',Ring1:'Ring 1',Ring2:'Ring 2',HelmAquatic:'Atemgerät',WeaponAquaticA:'Unterwasser A',WeaponAquaticB:'Unterwasser B'};
const GR=[['Rüstung','Helm Shoulders Coat Gloves Leggings Boots'],['Waffen','WeaponA1 WeaponA2 WeaponB1 WeaponB2'],['Schmuck','Backpack Accessory1 Accessory2 Amulet Ring1 Ring2'],['Unterwasser','HelmAquatic WeaponAquaticA WeaponAquaticB']].map(([t,x])=>[t,x.split(' ')]);
const CD={Armorsmith:'Rüstungsschmied',Artificer:'Konstrukteur',Chef:'Koch',Huntsman:'Jäger',Jeweler:'Juwelier',Leatherworker:'Lederer',Scribe:'Schreiber',Tailor:'Schneider',Weaponsmith:'Waffenschmied',Handiworker:'Heimwerker'};
const RC={Human:'Mensch',Asura:'Asura',Charr:'Charr',Norn:'Norn',Sylvari:'Sylvari'},GN={Male:'männlich',Female:'weiblich'};

export {PR,WT,SL,GR,CD,RC,GN,RG,mountName,masteryRows};
