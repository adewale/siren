export const cases=[
  ['unknown','noSuchDiagram'],['bad-info','info bad'],['missing-label','sequenceDiagram\nA->B'],
  ['bad-pie','pie\n"X": -2'],['source-limit','info',{limit:3}],['output-limit','info',{outputLimit:20}],
  ['responsive','info',{responsive:false}],['font','info',{fontFamily:'Serif',fontSize:20}],
  ['edge-limit','flowchart LR\nA-->B-->C',{maxEdges:1}],
  ['direction','flowchart LR\nA-->B',{maxWidth:90,autoDirection:true}],
  ['theme','pie\n"X":1',{config:{theme:'dark'}}],
  ['padding','flowchart LR\nA-->B',{padding:32}],
  ['id-prefix','flowchart LR\nA-->B',{idPrefix:'probe-'}],
  ['disabled-links','classDiagram\nclass X\nlink X "https://example.org"',{links:false}],
  ['enabled-links','classDiagram\nclass X\nlink X "https://example.org"'],
  ['blocked-links','classDiagram\nclass X\nlink X "javascript:alert(1)"'],
  ['inert-port','classDiagram\nclass A\nlink A "https://example.org:wrong.port"'],
  ['relative-brace','classDiagram\nclass A\nlink A "https{://example.org"'],
  ['implicit-start','gantt\nA: 2d\nB: 3d',{now:Date.UTC(2024,1,28,8)}],
  ['epoch','gantt\nA: 2d\nB: 3d',{now:0}],
  ['disabled-images','flowchart LR\nA@{ img: "https://example.org/a.png", w: 60, h: 60 }',{images:false}]
].map(([id,source,options])=>({id,source,options}));
