/* Pack the Van: the data. Objects, adventures, challenges, achievements.
   Add an object: draw it in sprites-items.js, then give it a line here. */
(function () {
  "use strict";
  const PTV = window.PTV;

  /* Where a thing is at home. One letter per kind of place. */
  const KIND = {
    c: "counter", v: "stove", n: "sink", k: "cupboard", d: "drawer", D: "bigdrawer", f: "fridge", t: "table",
    s: "seat", b: "bed", r: "rail", w: "wardrobe", e: "floor", x: "boot", a: "dash", g: "glove", p: "wall", u: "hooks", y: "bag",
  };
  PTV.KIND_NAME = {
    counter: "the worktop", stove: "the stove", sink: "the sink", cupboard: "a cupboard at the back", drawer: "a kitchen drawer",
    bigdrawer: "the locker under the bench", fridge: "the fridge", table: "the table", seat: "a seat", bed: "the loft bed", rail: "the wardrobe rail",
    wardrobe: "the cupboard under the hanging rail", floor: "the floor by the door", boot: "the trunk", dash: "the dashboard", glove: "the glovebox",
    wall: "the loft wall", hooks: "the hooks by the window", bag: "the camera bag",
  };

  /* id: [name, description, tags, homes, flags]
     flags: s = can sit on top of things, f = flat top (things can sit on it), h = can hang, p = can be pinned to a wall,
            y = symmetrical (no mirror), b = has a second pose (.b sprite), r = can be laid on its side, C = container,
            sound: W wood (default), M metal, S soft, G glass, P paper */
  const RAW = {
    mug_enamel: ["Enamel mug", "Yellow, with mountains. Chipped on the rim, and better for it.", "coffee kitchen", "cktnha", "sM"],
    mug_cat: ["Cat mug", "The orange cat has watched every sunrise from the table.", "coffee kitchen decor", "cktnh", "sM"],
    kettle: ["Gooseneck kettle", "For pour-over coffee on the gas stove. It whistles a little flat.", "coffee kitchen", "cvk", "M"],
    french_press: ["French press", "For the mornings when nobody wants to wait.", "coffee kitchen", "ckt", "G"],
    moka_pot: ["Moka pot", "It gurgles when it's ready. You can hear it from outside.", "coffee kitchen", "cvk", "M"],
    dripper: ["Pour-over dripper", "A paper filter, hot water, three slow minutes.", "coffee kitchen", "ckth", "sG"],
    coffee_tin: ["Coffee tin", "Ground this morning. The whole van smells of it.", "coffee food", "ckh", "sM"],
    plates: ["Enamel plates", "Three of them. Nobody remembers why three.", "kitchen", "kctn", "sfyM"],
    cutlery: ["Cutlery roll", "Forks, knives and one very good spoon.", "kitchen", "dckt", "sM"],
    pan: ["Frying pan", "Breakfast wraps start here.", "kitchen", "vkcD", "sM"],
    pot: ["Enamel pot", "Red, speckled, big enough for soup for two.", "kitchen", "vkc", "M"],
    food_box: ["Lunch box", "Leftover pasta. Still good tomorrow.", "food", "fkct", "sfy"],
    jam_jar: ["Plum jam", "Homemade, from somebody's grandmother.", "food", "fkcth", "sG"],
    zacusca: ["Zacuscă", "Roasted aubergine and pepper spread. A jar never lasts a weekend.", "food", "fkcth", "sG"],
    bread: ["Bread", "Still warm when it went in the bag.", "food", "ckt", "sS"],
    apples: ["Apples", "From a tree by the road. Small and sharp.", "food", "ctkf", ""],
    tea_tin: ["Tea tin", "Linden flowers, picked in June.", "food tea", "kchd", "sM"],
    teapot: ["Teapot", "It pours badly and nobody minds.", "kitchen tea", "cktv", "G"],
    thermos: ["Thermos", "Tea at the top of the hill is worth the weight.", "kitchen winter", "cktasxD", "M"],
    milk: ["Milk", "For the coffee. Mostly.", "food", "f", "G"],
    eggs: ["Eggs", "Bought from a gate with an honesty box.", "food", "fk", "sfy"],
    cheese: ["Cheese", "Telemea from the market, wrapped in paper.", "food", "f", "s"],
    water_canister: ["Water canister", "Twenty litres. Heavier than it looks.", "essentials", "ex", ""],

    jacket: ["Field jacket", "Four pockets. One always has a lens cap in it.", "clothes", "rus", "hyS"],
    raincoat: ["Raincoat", "Bright enough to be found in fog.", "clothes rain", "ru", "hyS"],
    parka: ["Winter parka", "Warm down to minus fifteen, allegedly.", "clothes winter", "rus", "hyS"],
    sweater: ["Wool sweater", "Smells faintly of campfire. It always will.", "clothes", "wDsbo", "sfyS"],
    tshirts: ["T-shirts", "Two. The stripy one is the favourite.", "clothes", "wDo", "sfyS"],
    jeans: ["Jeans", "Folded once, properly.", "clothes", "wDo", "sfyS"],
    socks: ["Socks", "One pair too few, as always.", "clothes", "dwD", "sS"],
    beanie: ["Beanie", "Mustard yellow, with a pompom.", "clothes winter", "wdDoas", "sS"],
    scarf: ["Scarf", "Long enough to go round twice.", "clothes winter", "wdDos", "sS"],
    mittens: ["Mittens", "With a snowflake on each.", "clothes winter", "wdDaog", "sS"],
    towel: ["Towel", "Dries fast, which is its whole job.", "clothes", "wDso", "sfyS"],

    boots: ["Hiking boots", "Still dusty from the last ridge.", "footwear", "exD", "S"],
    wellies: ["Rubber boots", "For the reeds at the edge of the lake.", "footwear rain", "ex", "S"],
    snow_boots: ["Snow boots", "They squeak on cold snow.", "footwear winter", "exD", "S"],
    slippers: ["Slippers", "Van shoes. They never touch the ground outside.", "footwear cosy", "eD", "S"],

    pillow: ["Pillow", "Striped ticking, a bit flat in the middle.", "bedding", "bso", "sfyS"],
    blanket: ["Wool blanket", "Red check. Scratchy in the best way.", "bedding cosy", "bswoxD", "sfyS"],
    quilt: ["Quilt", "Rolled up, it takes more room than a person.", "bedding winter", "boxs", "S"],
    sleeping_bag: ["Sleeping bag", "Good to zero degrees. Comfortable to five.", "bedding", "bxowD", "yS"],
    hot_water_bottle: ["Hot-water bottle", "Fill it from the kettle, put it by your feet.", "cosy winter", "bswD", "sS"],
    teddy: ["Bear", "He doesn't have a name. He doesn't need one.", "cosy decor", "bsha", "sS"],

    book_red: ["Trail guide", "The corners of the good pages are folded down.", "book", "hbtsda", "sfybP"],
    book_green: ["A novel", "Two hundred pages in. No idea who did it.", "book", "hbtsda", "sfybP"],
    book_blue: ["Bird guide", "A pencil tick next to the hoopoe.", "book nature", "hbtsda", "sfybP"],
    kindle: ["E-reader", "Coffee on, book on, nowhere else to be.", "book tech", "tbshda", "sy"],
    laptop: ["Laptop", "The edit is half done. It can wait for the rain.", "tech", "tsbDh", "sfyb"],
    cassette_player: ["Cassette player", "Red, loud, and older than the van.", "music", "htcsa", "fy"],
    tapes: ["Mixtapes", "Side A is for driving. Side B is for arriving.", "music", "dghat", "sfyW"],
    jigsaw: ["Stanley jigsaw", "Five hundred pieces. One is always under the bench.", "cosy decor", "htbsw", "sfybP"],
    journal: ["Journal", "Where each trip gets one page.", "book", "thdbag", "sfP"],
    ukulele: ["Ukulele", "Four strings, three chords, one song.", "music", "usb", "hy"],
    headphones: ["Headphones", "For listening back to the river.", "music tech", "tuhds", "hsy"],

    camera: ["Camera", "It shoots flat and grey. The colour comes back later.", "photo", "thysa", "s"],
    lens_zoom: ["Zoom lens", "For the far side of the valley.", "photo", "yhdt", "sy"],
    lens_prime: ["Prime lens", "Small, sharp, always the one on the camera.", "photo", "yhdt", "sy"],
    tripod: ["Tripod", "Three legs, two orange clips that stick.", "photo", "xeD", "r"],
    recorder: ["Field recorder", "For rain on the roof, the river, the fire.", "photo sound", "ytdhag", "sy"],
    memory_cards: ["Memory cards", "Labelled. This time, labelled.", "photo", "dygt", "sy"],
    batteries: ["Spare batteries", "Charged, probably.", "photo", "dygt", "sy"],
    binoculars: ["Binoculars", "For the ridge at sunset.", "photo nature", "uhtasy", "hsy"],
    camera_bag: ["Camera bag", "Canvas, with room for a camera and two more things than fit.", "photo", "stxeobD", "yCS"],
    photos: ["Tiny photographs", "Prints from the last trip, already curling.", "decor photo", "phta", "psP"],
    telescope: ["Telescope", "On a clear night you can see the moons of Jupiter.", "photo nature", "xobD", "r"],

    rod: ["Fishing rod", "A short travel rod. It has caught the smallest fish ever.", "fishing", "xDseb", ""],
    tackle_box: ["Tackle box", "Floats, hooks and a sandwich from last time.", "fishing", "xeD", "fy"],
    landing_net: ["Landing net", "Optimistic.", "fishing", "xu", "hr"],
    bucket: ["Bucket", "For water, fish, or sitting on upside down.", "fishing", "xe", "M"],
    camp_chair: ["Camp chair", "Folded, it is somehow longer than unfolded.", "fishing outdoor", "x", "yrS"],

    shovel: ["Snow shovel", "For when the quiet road stops being a road.", "winter", "x", "yM"],
    firewood: ["Firewood", "Dry beech, tied with string.", "winter cosy", "xeD", "y"],
    heater: ["Little heater", "It ticks as it warms up.", "winter", "ex", "yM"],
    goggles: ["Snow goggles", "Everything turns orange and cheerful.", "winter", "dauwg", "hsy"],
    umbrella: ["Umbrella", "Too big for the van. Comes anyway.", "rain", "ruxe", "h"],

    flashlight: ["Torch", "Lives in the same drawer on every trip.", "essentials light", "daghD", "s"],
    lantern: ["Lantern", "Hang it up and the whole van turns gold.", "essentials light cosy", "uthc", "hsyM"],
    first_aid: ["First-aid kit", "Mostly plasters. Mostly used for blisters.", "essentials", "oDkxw", "sfy"],
    map: ["Paper map", "No signal needed.", "essentials nav", "agdoth", "sP"],
    compass: ["Compass", "North is that way. Probably.", "nav", "agdt", "sM"],
    toiletries: ["Wash bag", "Toothbrush sticking out, as it should be.", "essentials", "wdDo", "sS"],
    candle: ["LED oil lamp", "It looks a hundred years old and charges from a USB socket.", "cosy light", "thcs", "sM"],
    van_lamp: ["Van lamp", "Hang it or stand it anywhere. It lights the whole van from the inside.", "essentials light cosy", "utcsk", "hsyM"],
    mini_stanley: ["Miniature Stanley", "Turquoise, covered in pastel dots, and usually the slowest thing on the shelf.", "decor", "ahtb", "s"],
    cactus: ["Cactus", "It asks for nothing.", "decor", "chta", "s"],
    postcard: ["Framed postcard", "A sunset over the sea. Somebody wrote 'wish you were slow' on the back.", "decor", "htpc", "psy"],
    sunglasses: ["Sunglasses", "On the dashboard, where they belong.", "essentials", "agdt", "sy"],
  };

  const STORE = (PTV.STORE = ["cupboard", "bigdrawer", "wardrobe"]);
  /* things that may also be packed away in a cupboard, besides those already listed with one */
  const STOW = ("teddy book_red book_green book_blue kindle cassette_player tapes jigsaw journal ukulele headphones camera lens_zoom lens_prime recorder memory_cards batteries " +
    "binoculars photos bucket lantern map compass candle mini_stanley postcard sunglasses goggles heater wellies pillow quilt").split(" ");
  const ITEMS = (PTV.ITEMS = {});
  for (const id in RAW) {
    const [name, desc, tags, homes, fl] = RAW[id];
    const it = {
      id, name, desc, tags: tags.split(" "), homes: homes.split("").map((c) => KIND[c]).filter(Boolean),
      st: fl.includes("s"), flat: fl.includes("f"), hang: fl.includes("h"), pin: fl.includes("p"), sym: fl.includes("y"),
      container: fl.includes("C"),
      sound: fl.includes("M") ? "metal" : fl.includes("S") ? "soft" : fl.includes("G") ? "glass" : fl.includes("P") ? "paper" : "wood",
    };
    /* The four cupboards (two at the back, the locker under the bench, the one under the hanging rail)
       all behave alike: what is at home in one is at home in every one of them. */
    if (STOW.includes(id) || it.homes.some((h) => STORE.includes(h))) for (const h of STORE) if (!it.homes.includes(h)) it.homes.push(h);
    /* poses: base, second pose, laid on its side; each can be mirrored unless symmetrical */
    const poses = [{ s: id, flat: it.flat && !fl.includes("b") }];
    if (fl.includes("b")) { poses[0].flat = id === "laptop" ? false : false; poses.push({ s: id + ".b", flat: true }); }
    if (fl.includes("r")) poses.push({ s: id + "~r", flat: false, lying: true });
    it.poses = [];
    for (const p of poses) { it.poses.push(p); if (!it.sym) it.poses.push({ s: p.s + "~f", flat: p.flat, lying: p.lying }); }
    if (id === "jigsaw") { it.poses[0].flat = false; }
    ITEMS[id] = it;
  }
  PTV.ITEM_IDS = Object.keys(ITEMS);
  PTV.poseSize = function (id, v) { const s = PTV.spr(ITEMS[id].poses[v || 0].s); return [s.width, s.height]; };

  /* ---------- adventures ---------- */
  const B = (label, tags) => ({ label, tags: tags.split(" ") });
  PTV.LEVELS = [
    {
      id: "weekend", n: 1, name: "A Weekend Away", scene: "field", t0: 0.05, t1: 1, keepsake: "lights",
      blurb: "Two days, one field, no plans. Coffee things, something warm, somewhere soft.",
      boxes: [B("Kitchen", "coffee kitchen food"), B("Soft things", "clothes footwear bedding"), B("Odds", "*")],
      core: "mug_enamel kettle dripper coffee_tin bread zacusca plates sweater tshirts socks boots pillow blanket lantern".split(" "),
      pool: "jam_jar apples book_red flashlight towel map cutlery".split(" "), pick: 1,
      ch: [
        ["A coffee corner: kettle, dripper and mug on the worktop", (q) => q.in("kettle", "counter", "stove") && q.in("dripper", "counter") && q.in("mug_enamel", "counter")],
        ["Boots by the door", (q) => q.in("boots", "floor")],
        ["Make the loft bed with the pillow and the blanket", (q) => q.in("pillow", "bed") && q.in("blanket", "bed")],
      ],
    },
    {
      id: "lake", n: 2, name: "Fishing by the Lake", scene: "lake", t0: 0, t1: 1, keepsake: "pothos",
      blurb: "A foggy morning, a rod, and the smallest fish ever. The fog lifts as you pack.",
      boxes: [B("Fishing", "fishing"), B("Kitchen", "coffee kitchen food"), B("Wet weather", "*")],
      core: "rod tackle_box landing_net bucket camp_chair wellies raincoat camera binoculars thermos food_box mug_enamel kettle flashlight towel cheese".split(" "),
      pool: "map beanie apples bread book_blue recorder moka_pot eggs".split(" "), pick: 2,
      ch: [
        ["All the fishing gear in the trunk or on the hooks", (q) => q.all("fishing", "boot", "hooks")],
        ["Raincoat on a hook, rubber boots by the door", (q) => q.in("raincoat", "hooks") && q.in("wellies", "floor")],
        ["Binoculars within reach of the front seat", (q) => q.in("binoculars", "dash", "seat")],
      ],
    },
    {
      id: "rain", n: 3, name: "A Rainy Weekend", scene: "forest", t0: 0, t1: 1, keepsake: "rug",
      blurb: "Rain on the roof, warm lights inside. Books, tea and nowhere to be.",
      boxes: [B("Cosy", "bedding clothes footwear cosy"), B("Books & music", "book music tech"), B("Tea things", "*")],
      core: "blanket pillow sweater socks slippers book_red book_green kindle laptop teapot tea_tin mug_cat candle van_lamp jigsaw cassette_player tapes umbrella raincoat".split(" "),
      pool: "headphones hot_water_bottle journal teddy ukulele jam_jar mug_enamel".split(" "), pick: 2,
      ch: [
        ["Tea for one: teapot and cat mug on the table", (q) => q.in("teapot", "table") && q.in("mug_cat", "table")],
        ["Stack one book on another", (q) => q.stacked("book") >= 1],
        ["Dry feet: slippers by the door, umbrella hung up", (q) => q.in("slippers", "floor") && q.in("umbrella", "hooks", "rail")],
      ],
    },
    {
      id: "photo", n: 4, name: "The Photographer's Expedition", scene: "ridge", t0: 0, t1: 1, keepsake: "bunting",
      blurb: "Golden hour on the old mountains, then the Milky Way. Everything fragile needs a safe place.",
      boxes: [B("Camera kit", "photo"), B("For the ridge", "essentials nav clothes footwear"), B("The rest", "*")],
      core: "camera lens_zoom lens_prime tripod recorder memory_cards batteries binoculars camera_bag telescope laptop photos map flashlight thermos jacket boots food_box".split(" "),
      pool: "compass sunglasses journal book_blue headphones mug_enamel dripper van_lamp".split(" "), pick: 3,
      ch: [
        ["Three things inside the camera bag", (q) => q.count("bag") >= 3],
        ["Tripod and telescope in the trunk", (q) => q.in("tripod", "boot") && q.in("telescope", "boot")],
        ["Pin the tiny photographs to the loft wall", (q) => q.in("photos", "wall")],
      ],
    },
    {
      id: "winter", n: 5, name: "Winter Camping", scene: "snow", t0: 0, t1: 1, keepsake: "curtains",
      blurb: "Snow, silence, and a van full of wool. Bulky things first.",
      boxes: [B("Wool", "clothes footwear"), B("Bedding", "bedding cosy"), B("Winter kit", "winter"), B("Kitchen", "*")],
      core: "parka snow_boots beanie scarf mittens sweater socks quilt blanket sleeping_bag hot_water_bottle shovel firewood heater goggles thermos kettle tea_tin mug_enamel pot lantern".split(" "),
      pool: "pillow candle van_lamp book_green zacusca slippers teapot first_aid".split(" "), pick: 3,
      ch: [
        ["Lift the lid and put the kettle on the stove", (q) => q.in("kettle", "stove")],
        ["A warm bed: quilt, blanket and hot-water bottle in the loft", (q) => q.in("quilt", "bed") && q.in("blanket", "bed") && q.in("hot_water_bottle", "bed")],
        ["Parka on the wardrobe rail, snow boots by the door", (q) => q.in("parka", "rail") && q.in("snow_boots", "floor")],
      ],
    },
    {
      id: "great", n: 6, name: "The Great Adventure", scene: "sea", t0: 0, t1: 1, keepsake: "garland",
      blurb: "All the way to the sea. A bit of everything, and it all has to fit.",
      boxes: [B("Kitchen", "coffee kitchen"), B("Food", "food"), B("Clothes", "clothes footwear"), B("Bedding", "bedding cosy"), B("Gear", "*")],
      core: "kettle moka_pot mug_enamel mug_cat plates cutlery pan bread eggs milk zacusca water_canister jacket raincoat tshirts jeans socks boots slippers towel pillow blanket sleeping_bag camera camera_bag lens_zoom tripod recorder rod tackle_box book_red map first_aid lantern mini_stanley ukulele toiletries".split(" "),
      pool: "cactus postcard teddy sunglasses compass jam_jar apples binoculars van_lamp candle".split(" "), pick: 3,
      ch: [
        ["Nothing left on the table", (q) => q.empty("table")],
        ["Coffee in one place: moka pot and both mugs on the worktop", (q) => q.in("moka_pot", "counter", "stove") && q.in("mug_enamel", "counter") && q.in("mug_cat", "counter")],
        ["All the food in the fridge or a cupboard", (q) => q.all("food", "fridge", "cupboard", "bigdrawer", "wardrobe")],
      ],
    },
  ];
  PTV.FREE = {
    id: "free", n: 0, name: "Free Packing", free: true, t0: 0.1, t1: 0.9,
    blurb: "A random pile of things and no rules. Put them wherever looks right.",
    boxes: [B("This", "coffee kitchen food"), B("That", "clothes footwear bedding cosy"), B("The other", "*")], ch: [],
  };
  PTV.level = (id) => (id === "free" ? PTV.FREE : PTV.LEVELS.find((l) => l.id === id));
  PTV.RARE = "mini_stanley teddy cactus postcard photos mug_cat candle sunglasses compass ukulele".split(" ");

  PTV.ACH = [
    ["place", "Everything Has Its Place", "Finish an adventure."],
    ["coffee", "The Perfect Coffee Corner", "Set up coffee on the worktop."],
    ["rain", "Ready for the Rain", "Finish A Rainy Weekend."],
    ["photo", "Photography Enthusiast", "Put three things in the camera bag."],
    ["expert", "Expert Packer", "Do all three challenges in one adventure."],
    ["nothing", "Nothing Left Behind", "Finish The Great Adventure."],
    ["every", "A Place for Everything", "Finish all six adventures."],
    ["again", "Second Time Around", "Finish an adventure you have finished before."],
    ["free", "No Plan at All", "Finish a Free Packing session."],
    ["first", "Right First Time", "Finish with nothing out of place on the first check."],
    ["stack", "Tower of Things", "Stack three things on top of each other."],
    ["collector", "Collector", "Find 60 different objects."],
    ["keeps", "Souvenirs", "Unlock five keepsakes."],
  ];
  /* how each keepsake is earned, for the collection screen */
  PTV.KEEP_HOW = {
    lights: "Finish A Weekend Away", pothos: "Finish Fishing by the Lake", rug: "Finish A Rainy Weekend", bunting: "Finish The Photographer's Expedition",
    curtains: "Finish Winter Camping", garland: "Finish The Great Adventure", ferns: "Do every challenge in any two adventures", daisy: "Finish a Free Packing session",
  };
})();
