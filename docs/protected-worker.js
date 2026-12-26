"use strict";

// The decrypted site lives only in this worker's memory. A stopped worker starts
// locked again; neither a key nor a decrypted response enters persistent storage.
const base = new URL(self.registration.scope);
const sessionAsset = new URL("protected-session.js?v=human-1", base);
const packedModel = /^assets\/skills-0[1-8]\.bin$/;
const bootstrap = new Set([
  "protected-worker.js", "protected-unlock.js", "protected-session.js", "assets/protected-ui.js", "assets/industrial.css", "assets/transition-loading.css",
  "assets/portfolio-finder.js", "assets/portfolio-tools.css", "assets/chapter-tools.js",
  "assets/portfolio-layout.js", "assets/portfolio-layout.css",
  "assets/portfolio-viewer.js", "assets/portfolio-viewer.css",
  "assets/references/preview-cosplay-raiden-costume.webp", "assets/references/preview-cosplay-keqing-prop.webp",
  "assets/references/preview-tello-classroom.webp", "assets/references/preview-drone-components.webp",
  "assets/skill-view.js", "assets/skill-view.css", "assets/game-library.js", "assets/game-library.css",
  "assets/flight-lab.css", "assets/flight-engine.js", "assets/flight-lab.js", "assets/stem-plate.svg", "assets/gate-video.js", "assets/gate-background.js", "assets/anfield-anthem.mp4", "assets/anfield-anthem.jpg", "assets/anfield-anthem.webp",
  "assets/liverpool-liver-bird-red.svg", "protected-site.json", ".nojekyll", "robots.txt",
  "assets/protected-media.js", "assets/reference-film.js", "assets/reference-media.css", "assets/reference-photography.js", "assets/reference-equipment.js", "assets/reference-stem.js", "assets/references/sources.json", "assets/references/studio-lighting-demo.mp4", "assets/references/drone-hover-poster.jpg", "assets/references/tello-reference.jpg", "assets/references/studio-lighting-demo-poster.jpg", "assets/references/drone-hover.mp4", "assets/references/cosplay-sword-portrait.webp", "assets/references/cosplay-keqing-prop.webp", "assets/references/studio-lighting.webp", "assets/references/drone-programming.jpg", "assets/references/tello-classroom.jpg", "assets/references/cosplay-raiden-costume.webp", "assets/references/drone-components.jpg"
]);
const shells = new Set([
  "index.html", "about.html", "experience.html", "education.html",
  "skills.html", "projects.html", "photography.html", "equipment.html", "stem.html", "contact.html", "sitemap.html", "404.html", "unlock.html"
]);
let files = null;
// The publication builder supplies only post-check, same-origin runtime files.
// The private archive already contains every page and its original resources.
const sessionResources = [
  ["assets/chapter-tools.js",16476,"b2562e4affb2f2d6ff58c999a1344f864ed69e82b94a694d61abc3d7507ec1ec"],
  ["assets/flight-engine.js",3910,"287ec80c96168745d6fb1cac9175bcc93a6c24c47abcc1626ec03a736c185c36"],
  ["assets/flight-lab.css",16957,"5de18524dc98fcaec1965ed0dd28d96517a5a05685d16a5af4e0adbce3280571"],
  ["assets/flight-lab.js",37319,"071031cfdcfdfa7180aee6648a009bf6107e190a324c15de77ec12ea696a2871"],
  ["assets/game-library.css",23655,"6805f8e73a283f99d6f92a1d3acecc11d27a96f9510e4e3d9d7477d7943e8760"],
  ["assets/game-library.js",41367,"88d45c80e9885f70e23bd007e285c06a95886b85aee98dcfecdc4beee11b185d"],
  ["assets/industrial.css",93745,"be73c22d38fc7648433005f63d268b5043687a68820b40c368fb347a984be50c"],
  ["assets/library/002add9b5358d658b1ad5fd7.bin",60516,"742103070d3e98c87d24c8be9a226d9656d5056458c32c6f9020dd6f2046e3f6"],
  ["assets/library/00cd8dfd8a5f9ab815cf06be.bin",118452,"051282b8796c5b6eabed9f3d57df2117e0baa7c304203ea5f43e9728313d8fea"],
  ["assets/library/02cf63415c9a1a524b3c7b05.bin",826800,"97608ea036b8dd5a149cfa83aefc204e29560af49fd67f7d7aadcfdadc90010e"],
  ["assets/library/02ecb2a84a2e5dc5afff817c.bin",85162,"142c45634a36abaa106658644b57559ae3659a0cac1629ff5d5a5e1be5d545ae"],
  ["assets/library/03de880d8d945a2e2a393c61.bin",156708,"1efc3e585b5a8fbca31be7f5fe03b450a3fbc780684f0f884a09d339f0e6dfdc"],
  ["assets/library/03fef0e8dcd390134c71f759.bin",83756,"fdba21921565ed37b53f93c8cc50b97210482e09e42bea44fbef0b0a101e43dd"],
  ["assets/library/05cb3be39b247953430e1cde.bin",192044,"1852ba6cf49206c06c124e4d256bb15d70dc305a44267ebdb9fb0974a2d3ffce"],
  ["assets/library/065ef477fa926c915a960c8f.bin",90210,"fca6edfd2cedf1e27ac11950b89499c1793fc6d7c3a7b51f9c47668555cdb9f7"],
  ["assets/library/08491c1961bd544f2aa8f03f.bin",152084,"5a0553033926c7470a8b171f0a0a72a1acdfcecfa8fa122af710580307ac4f6e"],
  ["assets/library/087eb5b362385ab83930db43.bin",154732,"04008cb7b9180787d0c1e9a832f9fdd27c1c3320ee32bcc27b172a3b1618a519"],
  ["assets/library/0a03c7622da643f1cabd68ee.bin",809975,"953cecf95d98876b766b06e6573cf17a7e396b7e408d2c315298698eb5f8bba3"],
  ["assets/library/0d56ef2c6ed5f482b1b7faf7.bin",182724,"94b73b7dfc0a0785dc37f420f89b22fe0a8d937fce990ea1a00c1b81f3b92811"],
  ["assets/library/0db6258512441d2966858c21.bin",203132,"cc4dfba85553d12b211d67f485326c5a316fcaedaebdfd0fa79d458d7a65f58c"],
  ["assets/library/0e15fbf72aa9f08c6dcb5b7e.bin",55720,"ff6f8c88511e02df6a66f8455b5ce7e9781d6ce01d2232cadf164715f993be9a"],
  ["assets/library/11d3bab99854a02993a69158.bin",827923,"169a5743f914528ac03d734bb76eb4688162aa84812d11cdc805bfc97fc72759"],
  ["assets/library/12b7ae8064b38efe561b7c8d.bin",44640,"dcd1848c7a8b77140c62b74bec77eea7dab70d4b41a8faa6bcca1c24a569cabe"],
  ["assets/library/1547a21f8fbbded73e357ee1.bin",108000,"05755f4f96282ccc67d35fc212c2908e1032b8860dc22816ad236b0b14374f67"],
  ["assets/library/18a0c9de52d6f11d91d4bc1f.bin",136496,"f0416b51a934687de412ccc12d68727614e5da2d37f319b3d91804a28f77acdf"],
  ["assets/library/1b5406aa7bea96d2570b4e04.bin",133628,"0f6a0c91ae9e913c9b3cb4c689509be2402fc9741a5f3a40f510331b355de91a"],
  ["assets/library/1d92cd645c4ed0483c9d3f66.bin",67398,"3b9464f27fe6b1fc65dc48d60acf14f31662ca78e1017de2bc927d6233dcc40e"],
  ["assets/library/1d9e91370fa894c2ee3e47fd.bin",31494,"ef0bce9bea25d005396a5573b8e42b448dd1042500905be320b41e461409603d"],
  ["assets/library/216b47546b4a6e40039b39fa.bin",34726,"f408aac1dc59c7c447040ecb8982768d8c7957260282372ae81bf3668514922d"],
  ["assets/library/2aa17be0d453ce45c9ddd9e9.bin",96228,"b8dfbd9c3483fc2875bb7d38852ee373719f78e7eb90500ca295c3db0f18c57d"],
  ["assets/library/2aa29f8d20e1f2d25e8ecfee.bin",143220,"a3eff499a7ffa243e8039e5ded40f9d354b07a72e815d68c4f0d71650cfe3184"],
  ["assets/library/2de2d76c6be69c79b441b581.bin",35992,"c76ab5fe0d8fdb583d445f1b2b6b5fc98317f6096141d57b867a785e3e9cd0b7"],
  ["assets/library/300929e502dd31ed4ea5c330.bin",116616,"fb85988de34929f0c859b9c77a203a7c0a287cd04fe8ca3758b768c8e75113f9"],
  ["assets/library/3078e948c8848766a76b3a11.bin",826879,"76340fd674a217a25282ee015c4036c125c6731467d09fac8698341862d54db0"],
  ["assets/library/326dc7aac66e46d57e27c378.bin",115148,"25efa403892d213d80e2bc8113a8983a76c93bfbeb0f6900e395d4bf6dfae1f8"],
  ["assets/library/35566c84990d202cf77c1298.bin",828035,"b259448b9b096b77b8e83fb03cf3f599892541f912342305fffa6587fd240597"],
  ["assets/library/37541d5b44b4cb89e902d197.bin",47322,"da12d4e8524e10dd0dea8ade475bcbf1e4501bebca1a9e19fac39762184b8498"],
  ["assets/library/3c2675bb083409d06fed87c4.bin",99264,"8ba0dfc005ec6a7703aa598a6c3af94dc73d0ef2cc87d9098cb485062368a2c4"],
  ["assets/library/3ddf3c00bb640ab034a1f4e9.bin",80194,"c2659dfe5ce5cd3c298f51cd3b8a352b3d24f62f57da7f951f5a7db0a34b3ac5"],
  ["assets/library/403ca70ffa1631dd2ecc82d7.bin",823906,"21ac8f4a0c05286b5a6f7cb892b8b8eaaa4dd5c88011e5692e936e6092afe0b2"],
  ["assets/library/4226cd6faf0f5a48ba54414e.bin",826781,"80bf921bd64c6051719ed558d363d5d65c502e429f5c199b09e12d7c7af09be7"],
  ["assets/library/427d76c18a342c91936d93a4.bin",827188,"70aeb0f45c8fc95c3e145aa9d0d333d6def7efde2a7e3946988dac6e2b359ce9"],
  ["assets/library/45819a1650a2d969fab9d199.bin",827256,"138e24a26ef692b44d8b605de5f037db94c39a22999d8942e06ca332e9ed7647"],
  ["assets/library/460657509c35f28d4e7a0686.bin",59134,"ab25827c1198ba9ad987dc2a7258c21e65eb350bfe6592fc14d40c5cfe2e35e3"],
  ["assets/library/4733ae14dfeb96380e39d9f3.bin",98106,"818512ccf9db5a0da7dcf885c11778d2001dddbedaf09402a256d976e32ecea6"],
  ["assets/library/5191312f360e6184d437b9ae.bin",827570,"400bbcf7f5b5a60f577c3f042ed577d74a186dc46b0eb1aa0d68e3a439295b29"],
  ["assets/library/5593638cb63f5827f2696912.bin",68098,"6976f20dc3c51ff716882fbd8c517795549184128e5a42ada97a7eb5b8ef3939"],
  ["assets/library/5670a7a42b2cf919b9bef05a.bin",102890,"5092af53c19bd39827bd6d5b46c4c891b1e81b29e8d672007554aa222967d8f3"],
  ["assets/library/5c601e7eca6e70ed3cf9822f.bin",56954,"f4bab481a37cfc4bd10258ea098a007b5791a283575ed3dd17b2bf8673199cbd"],
  ["assets/library/5d0cd4b053e878faac50cd41.bin",83648,"d3ecc93842506dcb5aaa7f9810cc9e74825799658c96462df828010c52ad1f27"],
  ["assets/library/617b091219a3156fb20655cd.bin",157770,"8e6cfc66fd92a4be5b7b6c4c8ab132947367b68581653ac11865b44e573f7b19"],
  ["assets/library/6307f5f2a5360988d884ec8c.bin",33700,"40ea2570db09a931c05c4bdd2bbb321bc11364cccc91a989f4bb5a4de0103d73"],
  ["assets/library/637dd483e7739bfbc14124f1.bin",53242,"9d006525c14eefdff639ae3342ee32f6d222aca9b8b14a5659fddae27b5588a7"],
  ["assets/library/639f2a4b287daad0ec1e95fa.bin",29562,"dbaa020325d0882e1d79ca047e4b7bc44a88310ee9bbe4ba52e7a61a32823ca4"],
  ["assets/library/6482b52b0562f17bd9b1767e.bin",64016,"1b408d2f8f863ad7444db8bbfce64496afa160487954688e461ffb5a0ecb1baf"],
  ["assets/library/67164a0e2d0395afa774170d.bin",64074,"eee96e3d315ad003df15600dcfda5d1a951bf12f3c2ef135906ca5db647880aa"],
  ["assets/library/67948036c0caa8a876b6bd33.bin",64440,"0457004b398e6b6948aeaf75856fb1cd41b9a7474f2f60ef54fe35fcc9cf7ee0"],
  ["assets/library/72897c4ce633319b88b1449d.bin",105470,"9b9d6c56e26f0ff386e81bd04755ddf57f46db0f1d7af746ac530e01cd3ffe98"],
  ["assets/library/73842a8538b0783c504325ee.bin",287308,"23123e0cfafea31d626eaa06835b8a9593b61f7610da99ed0d01f8c1628b0998"],
  ["assets/library/76b9d41ced1f983b19807b28.bin",833445,"b14b1c83542294f60f7e45aee6c791906ac91b8ff17ec46a01d64235b8005ac3"],
  ["assets/library/7af1f01d6c0c9966fc001fe1.bin",18160,"860a0c922d8560acbf7d794d68015ecd1cefdcfe6628b6ad01632509a7510533"],
  ["assets/library/7afdc462177f8577f4b5ecde.bin",96546,"fd513c10e5abd1e8e4f8b7d22a86c5b8387df76f255c207747e7060d0bc94361"],
  ["assets/library/7ba8f2988e30b93ea8b7b833.bin",438014,"bf1174e0c2f4d5e265bc947725b1138454aee184c07adbb658486e234f0dd868"],
  ["assets/library/7c4f390568b4004df01f0153.bin",29560,"412c0e3ada24a2b3ded1c14ad690ca363b9fd21864da3b647cb67122865920ca"],
  ["assets/library/82f508b874a5411b4ff84941.bin",821401,"91138f0de446f0eee980bcb0577dbafed8849328fbc89108048fa4897e911ce4"],
  ["assets/library/84c6b634d32c5349d8ec70ef.bin",124408,"f5a4206ddc7488173a0a73aaf366cf48d6894969cefa08135034aa0d55cb6735"],
  ["assets/library/861aa3f65b592bdcba69f7be.bin",27890,"6a3b75bd0ed4ca343ca70f02d847d815341e8590cfb7ba1eb9ebb94217f83f29"],
  ["assets/library/8a8c221d044d099687cac2fd.bin",809647,"25b8d44633c5bd42fd6e7fde0cf48c54dbb4ed50453d9d81bb078fdb3916f0ee"],
  ["assets/library/8c5da39a8ba3006475dc7893.bin",36184,"6a73c36d6511a5694243a986253ec85275319995562464565da9865d47e96071"],
  ["assets/library/8f48fa4e511f8ad7152ae675.bin",831424,"99714774d35f1c8345e878afe6a066324237314c90f121db445b8d0f3d568a0b"],
  ["assets/library/9096cd91a1b0ddbdf2a4b6be.bin",137204,"3c40906cf17ba6e453c8e697a7b3f08bb51acc08ed4d62965b665160bfb3e6df"],
  ["assets/library/9253447e9b94e00c09883008.bin",84682,"c20784058e06745f4a01dcf7c6944e2728725059af55374b2c565e3e3ebb1a1f"],
  ["assets/library/9331702432b9ac8e01735900.bin",107068,"6a11c8e6de3d880cfaedee45c9f2a73f2eebcb8d1b6343203e38d97868561882"],
  ["assets/library/983c9120c79e9a34fcb785a1.bin",84500,"9497d66e62029510932249db7741b04fd664e527da071ec2f862598ba62cdd8f"],
  ["assets/library/99a8f90b5426534a9147841e.bin",274804,"9e349ae1c35d643703a4ab2a4698bbc5a4a87e7716a1509d74711848dad03889"],
  ["assets/library/9a879cbcbad2972d346716cf.bin",105772,"2bec244d7316531aed6c6a5022d8348c11c22f1a916b93847ac2a7dbb03f9716"],
  ["assets/library/9cbd4ea566fd5469fb8987f4.bin",127390,"978381d85e2cbe5850349b1a6ff8a8c8834019b02dd086b9ea148f14cabe8a75"],
  ["assets/library/9ecc39d8f716badfa0837fc2.bin",28592,"81da0b6ab8dad17cae3ca1a3d768cb46cbfee2ce33de6c5137a14b792bdc7bb4"],
  ["assets/library/9ee2fa8c7ada56126a5d52e0.bin",32372,"521673d4b1b8f0239765dfe7f51d7f4e863f8b8fb82db181e076190618ebc660"],
  ["assets/library/9f7b71504ef77634fcb7da23.bin",63278,"938a8d527c5983be3eae5543df33a048ff93488ef4ec6e73e337cc53136c2acb"],
  ["assets/library/a19f9e652029b77d4ec99a71.bin",31304,"35a43ce807a0aec4515108d4b315f7f212590c4a30c55136582872ae5749bf30"],
  ["assets/library/a2c67b6848de5748d02c80b2.bin",824297,"3b074df44b0939a0bd5671a0c2d58bb106a1225aba04c95d39120aae1ee45967"],
  ["assets/library/a3d6718ddcfcf58d3dc4ae46.bin",71076,"b234660530ec97a356bb97c9a5b6dcb6d6dab5f0ee043b4a88d8c540499dc737"],
  ["assets/library/a684f1b573ef73367ce9372e.bin",824551,"d54a27fcb96b8ccc8957d0e5b021cfcaf2e813c1851b8e448897fd60a429ce40"],
  ["assets/library/a6888a1a09c19bb4c00e6d2d.bin",106966,"d52924096902e1d3698eadf7c7a4dbc031a224ca5f00eccc8ed30184a348a758"],
  ["assets/library/a69c8e902e8385a83fde2bfa.bin",23316,"13672b5531c7ff492e8c6bf8cf026c27e05ac5671d95535836cba1d59dc8d1aa"],
  ["assets/library/a7b9ece9fc0c9ba60d112a32.bin",121850,"42caf4abb20bb8ba960e716f488fd82ed8465924997292fa223e50f284a39c46"],
  ["assets/library/a82635a68fec8552cc4dd272.bin",43354,"4a1c80a9f7536cef82c9ee2199f7b6bfa5598ee42efcf169e5dd4d88e34b0793"],
  ["assets/library/a984d9a4f25447a7d32c46e0.bin",130748,"4db85793ca495ed5f260399afd1fd7e69cc892916e5fb54264e14b02594676c4"],
  ["assets/library/ab345e1668036ec076dfbc28.bin",139168,"430362ba154d29a5c1cb27ae8c1fc52bb871ab6c47376456df7dd1df2f194741"],
  ["assets/library/ab58c6718b7b987ecb0e74b6.bin",503620,"4a956fffe078238d3b912351b1f329b995af08df76ec5961cbdd73608be8a566"],
  ["assets/library/aee89c0c89deed316baca2aa.bin",827200,"0ed41bdd77da5abd53f880d690734a200580166028612c9d7aa08c688f6245f8"],
  ["assets/library/af229602fe416925da1e2a48.bin",823656,"dfe231c07d71527fccf8edcbbffd0c3a20e9694cd483c07ed30b3b983f120b37"],
  ["assets/library/b66b4e4b72f2c5810d6832d1.bin",63372,"e654b2b6d67ba1a18f38d66c2071823b311f1d941ab1e3de252daca54df9c1e1"],
  ["assets/library/b6ff6cb4d44efd2f445a147a.bin",55416,"f1b1c24131064043918be03dd59dd10ca6ff8175940ac8fbedf3e1403e2a518a"],
  ["assets/library/b76dbe59c7fdcdfe3bfb9c9c.bin",262696,"13d51abd995888e49a52024c527ce42696ef096014e5b409e5a6d02f0d796b63"],
  ["assets/library/b7ba67eb5afeb821dd793770.bin",195764,"00709a3801254a9f2a993ac39861e0647fcd15f845304d56b993ea91f6500e09"],
  ["assets/library/b8182d0a01dcbf420fc30376.bin",123782,"fdf42c90feba7a1b285350c0a1475f257350119a39bb9d3285db9ca43fa7a62d"],
  ["assets/library/bd83431beb2b72bc45b70e11.bin",55934,"0e43be35f76a38b93e74866b05db59523b21739a8a53dfc51d857da5332dae24"],
  ["assets/library/bd8479cd9e183bcaf3f629c4.bin",51282,"6b00225ec1de1e6f3119cb1bf9b3927e6014c21e4dd1a919393a2b9930fb0ea4"],
  ["assets/library/befa1cba8d0560eeda99a068.bin",77748,"a47600ecf7af0e6d1ce71bfbf6171a3fedf2b9d1bdf6590c05926f33128bdce2"],
  ["assets/library/c0092664a22b56dcf72b83cb.bin",28056,"17117576e078e573751329763457d9907e600b7f2ca5e55469a65016bda8c86d"],
  ["assets/library/c1b49e1378700b509fb38d99.bin",92288,"1ece6a50723ea2ef74f16854adedf0b094a888f72aefbde78d2b5de2b53f7e52"],
  ["assets/library/c1e5d419f9c1d01509f0d10e.bin",796858,"1d0356e03c28ece199449f133790cc8beb11a68b0f41bb330b2aad9fd51375ba"],
  ["assets/library/c2f95b05650aee180aae7c8e.bin",51796,"9f99a861a80cb97545b10d0c4c86c3ba855e83a9077bf6425245f573ce5dd75b"],
  ["assets/library/c7d3ca649e2ce44a27b3673b.bin",227524,"b5c154c6938133c5aa228f3a9e66dc7482531afb24aa43218f41b474ab601239"],
  ["assets/library/c92e46cd30ab52b452173715.bin",37970,"a3248049ffed8053ab832dd19f81074bb625448754381ce2f8c6f6fa22441e68"],
  ["assets/library/catalog.bin",55039,"0c98feeedc345b380dce54277d639bb29ee2fd3ab4bf6c9e8b6412e2b34647f1"],
  ["assets/library/d1fb166501ca59702de46487.bin",212322,"402fd802e57673a557d062a8da350106342f7d05d9fd95e8d927429812579601"],
  ["assets/library/d47e790c98e8c350149150b4.bin",62990,"3050c0d6e3b1d6b7a0baa6f76dcb60402c75d6a4318c62e938771255f51a9645"],
  ["assets/library/d6b617215986cbb5a618de44.bin",77086,"312deb645cbc532aaf3bced5da4dbeb9941beb2aceb9596e94f16386b3041b27"],
  ["assets/library/d88f4c770a44ae70a0f336f6.bin",105030,"f7379f3f89c51e63671b6b7c55adad543c1f1e8245fa2b30adae818a358f53c6"],
  ["assets/library/d992f99fb4a72192f107c54f.bin",822691,"1b1f165f589e7677574765c8dcb729ac55cfdeaa5b2323c431003f68576b7510"],
  ["assets/library/de27282c632c19a15d72ca5b.bin",167958,"a206794fcd276215552e8d74df8d111b7aabd5198b75fd2756edb26c18fea019"],
  ["assets/library/dee4442ffbd77bf792b3ffeb.bin",96940,"3f19c33bc05fa3193629c0e198fd2d16a5338d6cae5f7e3b3bb50298998013d8"],
  ["assets/library/dfaa380a41d257093d4c69dd.bin",52258,"c834903a57abd03c6df598cec032e4a88f64310e2c4d75d212ddff80bb9a80cc"],
  ["assets/library/e5d7ca8d182bdfb051c859ad.bin",206258,"123aac973bee1f63f341dafa40d61066b34573a0070207cd76db820372b937be"],
  ["assets/library/e6f568ad825b516c64856fee.bin",826853,"520134fe4e595481d8a8e6afd85b6643ecbaa7354b3d70acb357f7e53bcafc00"],
  ["assets/library/e731883d1493b0d544a8b901.bin",126296,"29765a8305ba785c294ab3a0e5bd2fe4ec2cf3b5116be0470799f39a431cbfa9"],
  ["assets/library/e7c5ad9dfc4230b3c91cb9ad.bin",92244,"6e29673fd2d431320a200fe0f4c935a23ca19550af1fdc77ec635f933bfdfad4"],
  ["assets/library/e9455a8b82b681651d72d146.bin",78978,"e0cc27b25d00ecb58b827c9e47b0e662a44b6ba36fa23631aadeea9eecb48113"],
  ["assets/library/ee6fdf455046724f03fbc506.bin",33998,"a43e920a3688b9b6f59b8b2f3b6780e7d851815286010c86f0ae1f1dc57af2e7"],
  ["assets/library/ee95fe13687fb23b4135cd7e.bin",127574,"9e4cb8e98f48b537b3d3151de7e7d3c47c58b0cc799f95f1db4e555aa6b06efb"],
  ["assets/library/f01ff96c70be574c3ebe84ef.bin",57968,"d2258d3227f925e1174db7be45192357425f8337e42f1800a066264ced9c3b4a"],
  ["assets/library/f02d2ba8eba8116c139679a3.bin",823906,"5907da177e54e464b5c97265944e60a841d77c985dd6da51c79e995100294534"],
  ["assets/library/f359923c251dc93b5b254a5a.bin",72006,"85378ceec0ffd4286a5ccd593d92031a2e10c4368562e9d0682d14a95fd1bd51"],
  ["assets/library/f39fbaa15ee1ce27ead7996f.bin",104816,"1af8ef69c20e74a5fcd33d18ddd8b988edd3b22c9ffc9aed700c18701139d316"],
  ["assets/library/f6ae4b8dc7c240f809d45959.bin",71146,"12094b06c35a1a737054b73df3ce7d26343d802288ef9e8f004486233a2d93f5"],
  ["assets/library/fa569e7e393b9fb32aa611f3.bin",181778,"8fe4aa88a166d1842333f2af6cd8678f01f08c6c06d0a90cff0e338a137ded24"],
  ["assets/library/fab2987ddad464e37c9e1fec.bin",681169,"5dc037c8d28c66ccd99793a5dcc343d4421ccef8f4fd26b52107754862447d5a"],
  ["assets/library/fba17bbfa3f69256ac32bb51.bin",34904,"35764b81e1f20261ada9887ec07f160cc60a7cac73986fc8ce147cc4a118bb31"],
  ["assets/library/fdae1ebbde2311d2f629d56a.bin",51872,"547f2c940df74decdf0b8c29f3e275e566a58ceb694b7dd20256b04e65ecd2d2"],
  ["assets/library/fdfea8817607b1eb96ca82f8.bin",87100,"22bf5ab1332f3308abbe107ef62c7cb09cd64830a7e25008c9565d41591b41de"],
  ["assets/portfolio-finder.js",54157,"21ffd7b26e6a57a3d7a5d9c1b851cf66ce94d5383269665361ed78bbb880cd20"],
  ["assets/portfolio-layout.css",122769,"429236a534cdf34c97d4d817493f26b08a82806ba001fd47f0621f47c741d91e"],
  ["assets/portfolio-layout.js",45426,"4a480e1aa5b9046932425de556a2d9389c5cc4cadc2b5c6907bed3bb4ffb91f1"],
  ["assets/portfolio-tools.css",33549,"6b4f810eae241ad1fbc7f5553cf2c33bdded749ee55bf213fbc1de54ce76fb96"],
  ["assets/portfolio-viewer.css",17067,"15c0ff54aeedcc9734e5a76c2910b1ec6a18a97236006fc5e34d665592e40c0d"],
  ["assets/portfolio-viewer.js",40429,"b0bbcca2a0c7daa8c646e57167f34a0d37e4c6cf9870d28dfb59ab679913abb1"],
  ["assets/protected-media.js",53482,"b1aba17460c6ea7f0f5cfa873c88a025cc5e4d750745936d0da8a0d25c9adbd8"],
  ["assets/protected-ui.js",64812,"59325c56da97a6584962f08c1d0e523f86bdbbd34c099b15ee9a2a2b91412fb5"],
  ["assets/reference-equipment.js",10005,"7a4c3e3ea5e371eaaf83b00d7f5c51ac731f3769fcd6a6b8d35f3eef40b7857f"],
  ["assets/reference-film.js",11261,"9eb0752a6eb70655008edcbd74ab69ee07430241a84e8fed02d0d9abdadd3a57"],
  ["assets/reference-media.css",14615,"d35cc3156ed6b046bca3fa2e2a853cd06258c7ac6b4cc5f34c2fe4bc05bea74f"],
  ["assets/reference-photography.js",47921,"abe3624af61a78c05b86a19d8e1e22959d2d785cac0058a171fae936b7633a6a"],
  ["assets/reference-stem.js",40110,"183b4db7b125534f08a1c448c0af81396ca19f9b3b0b36b900a7897a42382d0a"],
  ["assets/references/cosplay-keqing-prop.webp",137920,"ea50c94db2466259e9f665d0b0f44fc5adb8ead5a1d2d7a783678d96e5799b16"],
  ["assets/references/cosplay-raiden-costume.webp",147776,"ed4afd52ea9619f29cb6534b4dfe86d5ab69f1e1f9081dd31164bd84d3b84ae7"],
  ["assets/references/cosplay-sword-portrait.webp",100856,"c7bfcdccaf482e3fc5fa52f7cc71a232a86544218f568fde6a1e6de8cf94da35"],
  ["assets/references/drone-components.jpg",281846,"c04826dd0198fc2538a3e239fd14014753cda5b58594303b57cc898c42576fe9"],
  ["assets/references/drone-hover-poster.jpg",244217,"a6de33f60d52b8abc28eae64536d681fc7bdb32d965050227bee3da30b19d819"],
  ["assets/references/drone-hover.mp4",1949342,"8cf676b3ecac0205f945dee2e79b24e989d8baa9bea0474738e62ecd59c0bf7d"],
  ["assets/references/drone-programming.jpg",211470,"3e29a017db51dba7dc1133dca30a40b755b13efde4a06457b146b5de0ed52aa2"],
  ["assets/references/preview-cosplay-keqing-prop.webp",15068,"f97684a78f0d35a60e25dfb0fd03bcafca347353093f35ac82efd29a08e3eb26"],
  ["assets/references/preview-cosplay-raiden-costume.webp",31048,"e6aab5fa8ec7c5c021e169d2a4dd5145ceb38d9e2adf7107565cb26f435e6a7d"],
  ["assets/references/preview-drone-components.webp",13364,"ce10647fb74f508b6a2fa211182a60d460937b613b16a5b7cd0f784287d975f9"],
  ["assets/references/preview-tello-classroom.webp",11200,"6ca56f757cacec4ae338617e9d7f78a85bbf0aefe260da96f920ddd78036eb9d"],
  ["assets/references/studio-lighting-demo-poster.jpg",43933,"cadff7890ff43c4f076665c6e96d4789f0091ef486186cf8ad286ed38da5400b"],
  ["assets/references/studio-lighting-demo.mp4",683807,"aa3fc5126a65b0248af2e1405d0121ba8894ce0628f26d2a1f33e43609b20645"],
  ["assets/references/studio-lighting.webp",47956,"99f655e9d3de09730d31db637311c38f054d26fc4feed9ab62c4b1d3fca0347a"],
  ["assets/references/tello-classroom.jpg",296932,"c6b931b2299c6f52267c4dc1a65e304385aac2c328a88737842fce13c0cb1ef4"],
  ["assets/references/tello-reference.jpg",65739,"aae3a6b2c0e0f4c3df6e5e51c62759b2e129b22d3855ea507cf45204ccb26e59"],
  ["assets/skill-particles.js",36958,"267430e4dce41ba784b8c1c2a64e890c3f61c3c72123b595cf54c70fa36032a1"],
  ["assets/skill-view.css",23837,"158144b8620805f524ec3fa8ec141e66041876c7c76214532ab1fecb2c84a44d"],
  ["assets/skill-view.js",30739,"7f0baaa5b0647b77b73939aa9a68f7f5426e36668902860cf60baff2db639203"],
  ["assets/skills-01.bin",247800,"0e53ef1923dd58dfb19e759de02328587f6b83dd5e8005190aa494fedc1a4960"],
  ["assets/skills-02.bin",256098,"3c131a7604515cf9ca659eb866628acd8e4426914c9bc73fa520b4a9bbc68ea9"],
  ["assets/skills-03.bin",275661,"4f31f6de8adab6f91ce09ffb74c506375df01d82384f95dd7f10220864b31773"],
  ["assets/skills-04.bin",299991,"c8842093bba02d416bbc456fec693e298772958417837e8fa9ed5e9e6ba2c8ee"],
  ["assets/skills-05.bin",232924,"cfbf4b6236e4f9248da8daab4ca9f4e7e52a7d8950df2aef0e6e06902e1f80df"],
  ["assets/skills-06.bin",279930,"dee379884abbbba4452a99e4d96f97f3c7d821cbb3078c68256ff8ae6b381993"],
  ["assets/skills-07.bin",295037,"a4d8f92c0465c69df9712528a6254ba6b802801b8ff0fce1f622caebe11e04af"],
  ["assets/skills-08.bin",281306,"1756416e354658ab24e02bdf9297bc11ffdebbaad1edcb01f055444477806361"],
  ["assets/stem-plate.svg",3420,"7a5a09ac2b0db02a109601f33be66f6f1232dc1291efb57291f0c6ea27ecf358"],
  ["assets/transition-loading.css",14173,"11b38d6639682c91403d148f4885dd896da305a7426b9d1abcb8120e7f9b2c65"],
  ["protected-session.js",17289,"95c108f3c404157049ef7b3d329f0486d46cf47e5bb0d45d748344ebac1c4560"]
];
const prepared = new WeakMap();
const mediaTypes = {
  css:"text/css; charset=utf-8", js:"text/javascript; charset=utf-8", svg:"image/svg+xml",
  mp4:"video/mp4", jpg:"image/jpeg", webp:"image/webp", bin:"application/octet-stream"
};
let preparing = null, sessionGeneration = 0;
let blockReceiver = null;
const allBytes = sessionResources.reduce((sum, item) => sum + item[1], 0);
function invalidatePreparation() {
  sessionGeneration++;
  const active = preparing;
  preparing = null;
  active?.abort();
}
function firstPartyAsset(path) {
  return bootstrap.has(path) || packedModel.test(path) || path === "assets/skill-particles.js" || libraryAsset.test(path);
}
async function unsealResource(key, path, bytes) {
  const catalog = path === "assets/library/catalog.bin";
  if (!key || bytes.length <= 32 || bytes.length > (catalog ? 512 * 1024 : 2 * 1024 * 1024) ||
      new TextDecoder().decode(bytes.subarray(0,4)) !== "LVG1") throw new Error("Invalid gallery item");
  const data = await crypto.subtle.decrypt({
    name:"AES-GCM", iv:bytes.subarray(4,16), additionalData:new TextEncoder().encode(path), tagLength:128
  },key,bytes.subarray(16));
  const magic = String.fromCharCode(...new Uint8Array(data).subarray(0,12));
  let type;
  if (catalog) type = "application/json; charset=utf-8";
  else if (magic.slice(4,8) === "ftyp") type = "video/mp4";
  else if (magic.slice(0,4) === "RIFF" && magic.slice(8) === "WEBP") type = "image/webp";
  else throw new Error("Invalid gallery format");
  return {type,data};
}
function preparedResponse(request, item, head) {
  if (item.type === "video/mp4") return mediaResponse(request, item, head);
  // Old tabs and tools can still read the original gzip. Only an opted-in
  // renderer receives the already expanded, bounds-checked particle packet.
  if (item.packet && request.headers.get("X-Particle-Packet") === "LVP2") {
    return response(item.packet,200,item.type,head,{
      "X-Particle-Packet":"LVP2", "Content-Length":String(item.packet.byteLength),
      "Vary":"X-Particle-Packet", "Cross-Origin-Resource-Policy":"same-origin"
    });
  }
  return response(item.data,200,item.type,head,{
    "Content-Length":String(item.data.byteLength),"Cross-Origin-Resource-Policy":"same-origin"
  });
}

async function expandModel(bytes) {
  const length = 8 + 8 * 102400;
  const packet = new Uint8Array(length);
  const reader = new Response(bytes).body.pipeThrough(new DecompressionStream("gzip")).getReader();
  let at = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      if (value.length > length - at) {
        reader.cancel().catch(()=>{});
        throw new Error("Invalid model size");
      }
      packet.set(value,at);
      at += value.length;
    }
  } finally { reader.releaseLock(); }
  const view = new DataView(packet.buffer);
  if (at !== length || view.getUint32(0) !== 0x4c565032 || view.getUint32(4,true) !== 102400) {
    throw new Error("Invalid model");
  }
  return packet.buffer;
}

// When the worker's network requests stall, let the same entrance window
// fetch the exact public bytes. This is a single-use, per-request channel.
// The window never receives a key, a private path or decrypted media.
const windowReads = new Map();
function readFromWindow(client, url, signal, append) {
  const {port1,port2} = new MessageChannel();
  const ticket = {id:client.id};
  windowReads.set(url.href,ticket);
  let cancel;
  return new Promise((resolve,reject) => {
    const fail = () => reject(new Error("Window transfer interrupted"));
    cancel = () => {
      try { port1.postMessage("CANCEL"); } catch {}
      fail();
    };
    signal.addEventListener("abort",cancel,{once:true});
    port1.onmessageerror = fail;
    port1.onmessage = ({data}) => {
      if (signal.aborted) return;
      if (data === "END") return resolve();
      if (!(data instanceof Uint8Array) || !data.length) return fail();
      try { append(data); } catch { cancel(); }
    };
    client.port.postMessage({type:"SITE_READ",url:url.href},[port2]);
  }).finally(() => {
    signal.removeEventListener("abort",cancel);
    if (windowReads.get(url.href) === ticket) windowReads.delete(url.href);
    port1.close();
  });
}

// The caller cannot add URLs. Validate the exact size and digest before
// retaining a file. Only public bytes or ciphertext enter the HTTP cache.
async function prepareResource(row, key, stop, announce, retry, client) {
  const [path, size, fingerprint] = row;
  if (!firstPartyAsset(path) || size < 1 || size > 16 * 1024 * 1024) throw new Error("Unknown resource");
  if (stop.aborted) throw new Error("Session ended");
  const cancel = new AbortController();
  const abort = () => cancel.abort();
  stop.addEventListener("abort",abort,{once:true});
  let timer;
  const watch = () => { clearTimeout(timer); timer = setTimeout(abort,15000); };
  try {
    const url = new URL(path,base);
    url.searchParams.set("rev",fingerprint.slice(0,16));
    if (retry) url.searchParams.set("retry","1");
    watch();
    const bytes = new Uint8Array(size);
    let pos = 0;
    function append(value) {
      if (cancel.signal.aborted || pos + value.byteLength > size) throw new Error("Invalid resource");
      bytes.set(value,pos);
      pos += value.byteLength;
      announce(pos);
      watch();
    }
    if (client) {
      await readFromWindow(client,url,cancel.signal,append);
    } else {
      const source = await fetch(url,{
        method:"GET",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
        cache:retry ? "reload" : "default",signal:cancel.signal
      });
      if (source.status !== 200) throw new Error("Missing resource");
      if (source.body?.getReader) {
        const reader = source.body.getReader();
        try {
          for (;;) {
            const {value,done} = await reader.read();
            if (done) break;
            if (value.byteLength) append(value);
          }
        } finally { reader.releaseLock(); }
      } else append(new Uint8Array(await source.arrayBuffer()));
    }
    if (pos !== size || cancel.signal.aborted) throw new Error("Incomplete resource");
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
    if (Array.from(digest,b => b.toString(16).padStart(2,"0")).join("") !== fingerprint) throw new Error("Mismatched revision");
    if (libraryAsset.test(path)) return await unsealResource(key,path,bytes);
    const type = mediaTypes[path.split(".").pop()];
    if (!type) throw new Error("Unexpected type");
    const resource = {type,data:bytes.buffer};
    if (packedModel.test(path) && typeof DecompressionStream === "function") {
      resource.packet = await expandModel(bytes);
    }
    return resource;
  } finally {
    cancel.abort();
    clearTimeout(timer);
    stop.removeEventListener("abort",abort);
  }
}

// A failed request can be retried through this same private port. Do not
// release the new session to any window until all of its bytes are ready.
async function prepareSession(session, port, abort, windowId) {
  const key = libraryKeys.get(session);
  const rows = sessionResources.filter(([path]) => key || !libraryAsset.test(path));
  const total = rows.reduce((n,row) => n + row[1], 0);
  const ready = new Map(), received = new Map();
  const signal = abort.signal;
  const cancel = e => { if (e.data === "CANCEL") abort.abort(); };
  port.onmessage = cancel;
  let loaded = 0, last = 0;
  const report = force => {
    if (signal.aborted) throw new Error("Session ended");
    if (!force && Date.now() - last < 80) return;
    last = Date.now();
    port.postMessage({type:"SITE_PROGRESS",loaded,total,count:ready.size,items:rows.length});
  };
  function waitForRetry(missing) {
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => abort.abort(), 180000);
      function finish() {
        clearTimeout(timer);
        port.onmessage = cancel;
        signal.removeEventListener("abort",finish);
        if (signal.aborted) reject(new Error("Session ended"));
        else resolve();
      }
      port.onmessage = e => { if (e.data === "RETRY") finish(); else cancel(e); };
      signal.addEventListener("abort",finish,{once:true});
      port.postMessage({type:"SITE_PAUSED",missing});
    });
  }
  let pending = rows, round = 0;
  report(true);
  while (pending.length) {
    // Stop the whole queue if nothing moves. Otherwise a stalled connection
    // spends a separate timeout on every group of files before offering help.
    const batch = new AbortController();
    const stop = () => batch.abort();
    const stopped = new Promise(resolve => batch.signal.addEventListener("abort",resolve,{once:true}));
    signal.addEventListener("abort",stop,{once:true});
    let offset = 0, failures = 0, idle;
    const parallel = round ? 4 : 6;
    const client = round % 2 && windowId ? {id:windowId,port} : null;
    const activity = () => {
      clearTimeout(idle);
      idle = setTimeout(stop,round ? 10000 : 6000);
    };
    async function collect() {
      while (offset < pending.length && !batch.signal.aborted) {
        const row = pending[offset++], name = row[0];
        const count = bytes => {
          if (batch.signal.aborted) return;
          activity();
          const previous = received.get(name) || 0;
          if (bytes > previous) {
            received.set(name,bytes); loaded += bytes - previous;
          }
          report(false);
        };
        try {
          const result = await prepareResource(row,key,batch.signal,count,round > 0,client);
          if (batch.signal.aborted) return;
          ready.set(name,result);
          failures = 0;
          count(row[1]);
        } catch {
          if (++failures >= parallel * 2) stop();
        }
      }
    }
    activity();
    try {
      // Some engines leave a read pending even after abort(). Don't wait
      // for it to reject. Its late callbacks cannot touch the next batch.
      const workers = Array.from({length:Math.min(parallel,pending.length)},collect);
      await Promise.race([Promise.all(workers),stopped]);
    } finally {
      clearTimeout(idle);
      signal.removeEventListener("abort",stop);
      stop();
    }
    report(true);
    pending = pending.filter(([name]) => !ready.has(name));
    if (!pending.length) break;
    if (++round === 1) {
      if (windowId) port.postMessage({type:"SITE_RETRYING"});
    } else await waitForRetry(pending.length);
  }
  if (signal.aborted || preparing !== abort || ready.size !== rows.length) throw new Error("Incomplete session");
  prepared.set(session,ready);
}

// Keep content reveals and explicit replay, but no second automatic arrival
// or departure loader when the complete site has already been prepared.
// Unknown archive versions continue to run unmodified.
function singleArrival(session) {
  const motion = session.get("assets/motion.js");
  if (!motion) return;
  const code = new TextDecoder().decode(motion.data);
  const intro = /if\s*\(firstArrival\)\s*showArrival\(["']intro["']\);\s*else\s*showArrival\(["']page["']\);/;
  const show = /function showArrival\(mode\s*=\s*["']intro["']\)\s*\{/;
  if (!intro.test(code) || !show.test(code) || !code.includes("function startPageMotion()") ||
      !code.includes("window.BHR_ENTRY") || !code.includes("window.BHR_LOADING")) return;
  const update = (path, text) => {
    session.set(path,{...session.get(path),data:new TextEncoder().encode(text).buffer});
  };
  const fitted = code.replace(intro, 'window.BHR_ENTRY?.release(); startPageMotion();')
    .replace(show, '$& if (mode !== "intro") return;');
  update("assets/motion.js",fitted);
  const entry = session.get("assets/page-entry.js");
  if (entry) update("assets/page-entry.js",new TextDecoder().decode(entry.data)
    .replace(/root\.classList\.add\(["']page-loading-pending["']\);/, ''));
}

let chapters = new Map();
// Only public landmarks used by the site. Match the session guard, and
// validate again here before constructing a destination for any window.
const returnSections = {
  "index.html": ["selected-work", "explore", "chapters"],
  "about.html": ["my-story", "now", "game-library", "about-approach-title"],
  "experience.html": ["overview", "shift", "practice"],
  "education.html": ["campus", "programme", "courses", "methods"],
  "projects.html": ["collection", "selected-work", "lunar", "aerovate", "photography"],
  "photography.html": ["ref-photo-title", "ref-photo-compare-title", "ref-photo-details-title", "ref-photo-workflow-title"],
  "equipment.html": ["overview", "camera-specs", "flash", "lighting", "lighting-notes"],
  "stem.html": ["overview", "flight-lab", "drone-reference", "activities", "ref-stem-flight-title"],
  "contact.html": ["contact-form"],
};

function isChapter(path) {
  return shells.has(path) && path !== "404.html" && path !== "unlock.html";
}

// A frozen window cannot reply to LOCKED. Its Client.url can still name the
// first document, even after a change of chapter. Remember only public
// route choices for the sender. Never accept a URL or a client ID.
function noteChapter(event) {
  const client = event.source, name = event.data.name;
  if (!files || event.origin !== base.origin || client?.type !== "window" ||
      !client.id || !inScope(client) || !isChapter(name) || !files.has(name)) return;
  if (!isChapter(pathFor(new URL(client.url)))) return;
  chapters.delete(client.id);
  const {language, section} = event.data;
  const entry = {name};
  if (typeof language === "string" && /^(?:zh-HK|zh-CN|en|ja|ko|th|ru)$/.test(language)) entry.language = language;
  if (returnSections[name]?.includes(section)) entry.section = section;
  chapters.set(client.id, entry);
  if (chapters.size > 64) chapters.delete(chapters.keys().next().value);
}

function gateLocation(client, entry) {
  const current = new URL(client.url), path = pathFor(current);
  if (!isChapter(path)) return client.url;
  const next = entry && entry.name !== path ? new URL(entry.name, base) : current;
  if (entry?.language) next.search = "?lang=" + entry.language;
  else if (/^\?lang=(?:zh-HK|zh-CN|en|ja|ko|th|ru)$/.test(current.search)) next.search = current.search;
  if (entry?.section) next.hash = entry.section;
  // A client URL may still point at a landmark the reader already left.
  else if (entry && returnSections[path]?.includes(next.hash.slice(1))) next.hash = "";
  // A navigation to the current document with a fragment can be handled as
  // a scroll, leaving the old document open. Force a real document load.
  // The public entrance removes this fixed flag before rendering the widget.
  if (next.hash) next.search += (next.search ? "&" : "?") + "lv-recheck=1";
  return next.href;
}

function validPath(path) {
  return typeof path === "string" && path.length > 0 && path.length < 2048 &&
    !/[\\%?#:\u0000-\u001f\u007f]/.test(path) &&
    path.split("/").every(part => part && part !== "." && part !== "..");
}

function pathFor(url) {
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return null;
  let path;
  try { path = decodeURIComponent(url.pathname.slice(base.pathname.length)); } catch { return null; }
  // Keep directory links working after unlock, including the copied Lunar Vow
  // entry point. Validate after adding the index so empty/traversal segments
  // elsewhere in the path are still rejected.
  if (path === "" || path.endsWith("/")) path += "index.html";
  return validPath(path) ? path : null;
}

function inScope(client) {
  if (!client) return false;
  try {
    const url = new URL(client.url);
    return url.origin === base.origin && url.pathname.startsWith(base.pathname);
  } catch { return false; }
}

async function trustedSource(event) {
  if (!event.source?.id || (event.origin && event.origin !== base.origin)) return false;
  return inScope(await self.clients.get(event.source.id));
}

function receiveFiles(entries) {
  if (!Array.isArray(entries) || !entries.length || entries.length > 10000) throw new Error("Invalid archive");
  const next = new Map();
  for (const entry of entries) {
    if (!entry || !validPath(entry.path) || next.has(entry.path) || !(entry.data instanceof ArrayBuffer)) throw new Error("Invalid archive entry");
    if (typeof entry.type !== "string" || !entry.type || entry.type.length > 160 || /[\r\n\u0000]/.test(entry.type)) throw new Error("Invalid content type");
    // An older entrance might still send the reserved entry as a file.
    if (entry.path === "assets/library-access.bin") { new Uint8Array(entry.data).fill(0); continue; }
    next.set(entry.path, {type:entry.type, data:entry.data});
  }
  if (!next.has("index.html")) throw new Error("Missing index");
  return next;
}

async function closeClients(port, requester) {
  const lastChapter = chapters;
  chapters = new Map();
  // Capture the old documents before acknowledging the lock. A replacement
  // page may already be displaying a new challenge by the time we check back.
  const windows = async () =>
    (await self.clients.matchAll({type:"window", includeUncontrolled:true})).filter(inScope);
  const clients = await windows();
  // A fast page on a slow connection has already hidden its contents and
  // requested the entrance, but can still have its old client ID after 100ms.
  // Accept a receipt only from that window, on a one-use private port.
  // This never changes the lock itself. The archive was cleared before
  // notifying any window. Non-responders still get the original fallback.
  const returning = new Set(), receipts = new Map();
  const fallbackDelay = 100;
  const fallbackAt = Date.now() + fallbackDelay;
  function tell(target, message, id) {
    if (typeof MessageChannel === "function") {
      const {port1, port2} = new MessageChannel();
      port1.onmessage = event => {
        if (event.data === "RETURNING") returning.add(id);
      };
      receipts.set(id, port1);
      try { target.postMessage({...message, fallbackAt}, [port2]); return; }
      catch { port2.close(); }
    }
    // One closing tab cannot interrupt notification of the remaining windows.
    try { target.postMessage(message); } catch {}
  }
  tell(port, {ok:true}, requester);
  for (const client of clients) {
    if (client.id !== requester) tell(client, {type:"LOCKED"}, client.id);
  }
  // A suspended tab may not react to the broadcast. Navigate only a document
  // from that snapshot that is still present and in the portfolio's scope.
  await new Promise(resolve => setTimeout(resolve, fallbackDelay));
  try {
    const pending = clients.filter(client => !returning.has(client.id));
    if (!pending.length) return;
    const current = await windows().catch(() => clients);
    const remaining = new Set(current.map(client => client.id));
    await Promise.all(pending.map(async ({id}) => {
      if (returning.has(id) || !remaining.has(id)) return;
      try {
        const client = await self.clients.get(id);
        if (returning.has(id) || !inScope(client)) return;
        const next = await client.navigate(gateLocation(client, lastChapter.get(id)));
        if (next && next.id !== id) return;
      } catch {}
      // A closed document has no listener. A still-covered document whose
      // navigation failed can retry locally through its own private port.
      try { receipts.get(id)?.postMessage("RELOAD"); } catch {}
    }));
  } finally {
    for (const receipt of receipts.values()) receipt.close();
  }
}

// Keep the window's large, authenticated gzip out of a single structured
// clone. Only one block may be outstanding. An acknowledgement can be lost,
// so accept the preceding offset again without appending its contents twice.
const blockSize = 48 * 1024;
function receiveBundle(message, port, id, signal, replacePort) {
  const size = message.size;
  if (!Number.isSafeInteger(size) || size < 18 || size > 30000000 || signal.aborted) {
    throw new Error("Invalid bundle");
  }
  const packed = new Uint8Array(size);
  const ticket = crypto.randomUUID();
  let timer, offset = 0;
  return new Promise((resolve,reject) => {
    function finish(error) {
      clearTimeout(timer);
      signal.removeEventListener("abort",cancel);
      if (blockReceiver?.ticket === ticket) blockReceiver = null;
      port.onmessage = port.onmessageerror = null;
      if (error) { packed.fill(0); reject(error); }
      else resolve(packed);
    }
    function cancel() { finish(new Error("Bundle cancelled")); }
    function ask() {
      try { port.postMessage({type:"ARCHIVE_NEXT",ticket,offset}); }
      catch { cancel(); }
    }
    function reset() {
      clearTimeout(timer);
      timer = setTimeout(cancel,12000);
      ask();
    }
    const listen = e => e.data === "CANCEL" ? cancel() : append(e.data);
    function append(data, replacement) {
      if (data?.type !== "ARCHIVE_BLOCK" || data.ticket !== ticket || signal.aborted) return;
      if (replacement) {
        // The window may have lost the reply path as well as the block.
        // A delayed retransmission must not take over a later exchange.
        if (data.offset !== offset && !(offset > 0 && data.offset === offset-blockSize)) {
          replacement.close();
          return;
        }
        port.onmessage = null;
        port.close();
        port = replacement;
        replacePort(port);
        port.onmessage = listen;
      }
      // A delayed binary message can turn up after the text retry and
      // several later blocks. Never let a stale copy cancel the new work.
      if (Number.isSafeInteger(data.offset) && data.offset >= 0 && data.offset < offset &&
          data.offset % blockSize === 0) {
        if (data.offset === offset - blockSize) ask();
        return;
      }
      if (data.offset !== offset) return cancel();
      const length = Math.min(blockSize,size - offset);
      try {
        if (typeof data.block === "string") {
          if (data.block.length !== 4 * Math.ceil(length/3)) return cancel();
          const binary = atob(data.block);
          if (binary.length !== length) return cancel();
          for (let i=0; i<length; i++) packed[offset+i] = binary.charCodeAt(i);
        } else {
          if (!(data.block instanceof ArrayBuffer) || data.block.byteLength !== length) return cancel();
          const block = new Uint8Array(data.block);
          packed.set(block,offset);
          block.fill(0);
        }
        offset += length;
        if (offset === size) finish();
        else reset();
      } catch { cancel(); }
    }
    // If an engine drops binary port messages, the same window can send
    // the same block as text to the same live worker. Never route via HTTP.
    blockReceiver = {ticket,id,append};
    signal.addEventListener("abort",cancel,{once:true});
    port.onmessage = listen;
    // A failed clone is silent on some engines. The sender retries that
    // block through the alternate transport after a short acknowledgement gap.
    reset();
  });
}

// Import the optional gallery key here, in the only context which uses it.
// The entrance never needs to clone a CryptoKey across processes. No archive
// entry is served until the whole bundle and all resources have been checked.
async function unpackBundle(packed, signal) {
  const parts = [], decoder = new TextDecoder("utf-8",{fatal:true});
  let length = 0, archive;
  try {
    const stream = new Response(packed).body.pipeThrough(new DecompressionStream("gzip"));
    const reader = stream.getReader();
    try {
      for (;;) {
        const {done,value} = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (signal.aborted || length > 96000000) {
          reader.cancel().catch(()=>{});
          throw new Error("Invalid bundle size");
        }
        parts.push(decoder.decode(value,{stream:true}));
        value.fill(0);
      }
      parts.push(decoder.decode());
    } finally { reader.releaseLock(); }
    archive = JSON.parse(parts.join(""));
  } finally {
    packed.fill(0);
    parts.length = 0;
  }
  if (archive?.version !== 1 || !Array.isArray(archive.files) || archive.files.length > 4096) {
    throw new Error("Invalid archive");
  }
  const next = new Map();
  let size = 0;
  for (const entry of archive.files) {
    const {path,type,data} = entry;
    if (signal.aborted || !validPath(path) || !/^[A-Za-z0-9_./-]+$/.test(path) || next.has(path) ||
        typeof type !== "string" || !type || type.length > 160 || /[\r\n]/.test(type) ||
        typeof data !== "string" || data.length > 40000000 || /[ \t\n\f\r]/.test(data)) {
      throw new Error("Invalid archive entry");
    }
    let bytes;
    if (typeof Uint8Array.fromBase64 === "function") bytes = Uint8Array.fromBase64(data);
    else {
      const decoded = atob(data);
      bytes = new Uint8Array(decoded.length);
      for (let i=0; i<decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
    }
    entry.data = "";
    size += bytes.byteLength;
    if (size > 64000000) throw new Error("Archive too large");
    if (path === "assets/library-access.bin") {
      try {
        if (bytes.length !== 32 || type !== "application/octet-stream" || libraryKeys.has(next)) {
          throw new Error("Invalid gallery entry");
        }
        libraryKeys.set(next,await crypto.subtle.importKey("raw",bytes,{name:"AES-GCM"},false,["decrypt"]));
      } finally { bytes.fill(0); }
    } else next.set(path,{type,data:bytes.buffer});
  }
  if (!next.has("index.html") || signal.aborted) throw new Error("Incomplete archive");
  return next;
}

// Confirm that this worker is listening before the entrance transfers
// ownership of its buffers. A late response cannot survive a session change.
function acceptArchive(port) {
  let timer;
  return new Promise((resolve,reject) => {
    timer = setTimeout(() => reject(new Error("Handoff timed out")),10000);
    port.onmessageerror = reject;
    port.onmessage = event => {
      if (event.data?.type === "UNLOCK" && event.data.preload === 1) resolve(event.data);
      else reject(new Error("Handoff cancelled"));
    };
    port.postMessage({type:"SITE_READY"});
  }).finally(() => {
    clearTimeout(timer);
    port.onmessage = port.onmessageerror = null;
  });
}

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("message", event => {
  let port = event.ports?.[0];
  if (event.data?.type === "ARCHIVE_BLOCK") {
    if (blockReceiver && event.source?.id === blockReceiver.id && (!event.origin || event.origin === base.origin) &&
        event.data.ticket === blockReceiver.ticket) blockReceiver.append(event.data,port);
    else port?.close();
    return;
  }
  if (!port) {
    if (event.data?.type === "CHAPTER") noteChapter(event);
    return;
  }
  const receivedGeneration = sessionGeneration;
  event.waitUntil((async () => {
    try {
      if (!await trustedSource(event)) { port.postMessage({ok:false, error:"Untrusted client"}); return; }
      let message = event.data;
      if (message?.type === "PREPARE_PORT") {
        const generation = sessionGeneration;
        message = await acceptArchive(port);
        if (generation !== sessionGeneration) throw new Error("Session changed");
      }
      if (message?.type === "STATE") {
        port.postMessage({ok:true, unlocked:files !== null, gateArtwork:true, siteBytes:allBytes, preloadPort:1,
          archiveBlocks:typeof DecompressionStream === "function" ? 1 : 0});
      }
      else if (message?.type === "OPEN_BUNDLE") {
        if (receivedGeneration !== sessionGeneration || message.preload !== 1 || !allBytes ||
            typeof DecompressionStream !== "function") throw new Error("Unexpected handoff");
        invalidatePreparation();
        const controller = preparing = new AbortController();
        const {signal} = controller;
        try {
          const packed = await receiveBundle(message,port,event.source.id,signal,nextPort=>{port=nextPort;});
          port.onmessage = e => { if (e.data === "CANCEL") controller.abort(); };
          port.postMessage({type:"ARCHIVE_RECEIVED"});
          const next = await unpackBundle(packed,signal);
          if (signal.aborted || preparing !== controller) throw new Error("Session ended");
          await prepareSession(next,port,controller,event.source.id);
          if (signal.aborted || preparing !== controller) throw new Error("Session ended");
          singleArrival(next);
          chapters.clear();
          files = next;
          port.postMessage({ok:true,prepared:true,hasPage:next.has(message.page)});
        } finally {
          port.onmessage = null;
          if (preparing === controller) preparing = null;
        }
      }
      else if (message?.type === "UNLOCK") {
        const next = receiveFiles(message.files);
        const key = message.libraryKey;
        if (key && key.type === "secret" && key.extractable === false && key.algorithm?.name === "AES-GCM" &&
            key.algorithm.length === 256 && key.usages?.includes("decrypt")) libraryKeys.set(next, key);
        invalidatePreparation();
        if (message.preload === 1 && allBytes > 0) {
          const controller = preparing = new AbortController();
          try {
            const windowId = message.windowRetry === 1 ? event.source.id : null;
            await prepareSession(next,port,controller,windowId);
            if (controller.signal.aborted || preparing !== controller) throw new Error("Session ended");
            singleArrival(next);
          } finally {
            port.onmessage = null;
            if (preparing === controller) preparing = null;
          }
        }
        chapters.clear();
        files = next;
        port.postMessage({ok:true});
      } else if (message?.type === "LOCK") {
        invalidatePreparation();
        files = null;
        await closeClients(port, event.source.id);
      } else port.postMessage({ok:false, error:"Unknown message"});
    } catch {
      port.postMessage({ok:false, error:"The site archive could not be loaded"});
    } finally { port.close(); }
  })());
});

function response(body, status, type, head, extra = {}) {
  return new Response(head ? null : body, {status, headers:{
    "Content-Type":type, "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff", ...extra
  }});
}

function mediaResponse(request, file, head) {
  const size = file.data.byteLength;
  const headers = {"Accept-Ranges":"bytes", "Content-Length":String(size)};
  // Range applies only to GET. There are no validators for the private in-memory
  // archive, so an If-Range request receives the complete current representation.
  const range = head || request.headers.has("If-Range") ? null : request.headers.get("Range");
  if (range === null) return response(file.data, 200, file.type, head, headers);
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  const invalid = () => response(null, 416, file.type, head, {
    ...headers, "Content-Length":"0", "Content-Range":`bytes */${size}`
  });
  // Serve one byte range only; malformed, multipart and impossible ranges never
  // return decrypted data or allocate a buffer based on an untrusted length.
  if (!match || (!match[1] && !match[2]) || !size) return invalid();
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return invalid();
    start = Math.max(0, size - suffix); end = size - 1;
  } else {
    start = Number(match[1]); end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return invalid();
    end = Math.min(end, size - 1);
  }
  return response(file.data.slice(start, end + 1), 206, file.type, head, {
    ...headers, "Content-Length":String(end - start + 1), "Content-Range":`bytes ${start}-${end}/${size}`
  });
}

// This fallback is used only if a locked navigation cannot fetch the entry
// point. All strings are local constants. Never insert the attempted URL or
// any response from the archive in the generated document.
function offlineGate(request, head) {
  const copy = {
    "zh-HK": ["未能載入驗證頁", "請檢查網絡，再重新載入。通過人機驗證後，就可以返到原本嗰頁。", "重新載入", "正在載入驗證頁…", "裝置已重新連線，可以再試。"],
    en: ["Can’t load verification", "Check your connection and reload. After the human check, you’ll return to the page you were on.", "Reload", "Loading verification…", "Your device is back online. You can try again."],
    "zh-CN": ["无法加载验证页面", "请检查网络连接后重新加载。通过人机验证后，即可返回原来的页面。", "重新加载", "正在加载验证页面…", "设备已重新联网，可以再试一次。"],
    ja: ["認証画面を表示できません", "接続を確認し、再読み込みしてください。認証が完了すると元のページに戻ります。", "再読み込み", "認証画面を読み込んでいます…", "接続が復旧しました。もう一度お試しください。"],
    ko: ["인증 페이지를 불러올 수 없습니다", "연결을 확인하고 새로고침하세요. 사람임을 확인하면 원래 페이지로 돌아갑니다.", "새로고침", "인증 페이지를 불러오는 중…", "다시 연결되었습니다. 한 번 더 시도해 보세요."],
    th: ["โหลดหน้ายืนยันไม่ได้", "ตรวจสอบการเชื่อมต่อแล้วโหลดใหม่ เมื่อยืนยันว่าเป็นมนุษย์แล้ว ระบบจะพาคุณกลับไปยังหน้าเดิม", "โหลดใหม่", "กำลังโหลดหน้ายืนยัน…", "อุปกรณ์กลับมาออนไลน์แล้ว ลองอีกครั้งได้เลย"],
    ru: ["Проверка недоступна", "Проверьте подключение и обновите страницу. Подтвердите, что вы человек, чтобы вернуться на прежнюю страницу.", "Обновить", "Загрузка страницы проверки…", "Соединение восстановлено. Попробуйте ещё раз."],
  };
  const requested = new URL(request.url || base.href, base).searchParams.get("lang");
  const locale = request.headers?.get("Accept-Language")?.split(/[,;]/)[0].trim().toLowerCase() || "";
  const preferred = /^zh-(cn|hans|sg)/.test(locale) ? "zh-CN" : locale.split("-")[0];
  const language = Object.hasOwn(copy, requested) ? requested :
    Object.hasOwn(copy, preferred) ? preferred : "zh-HK";
  const [title, hint, retry, loading, connected] = copy[language];
  // An empty link works without JavaScript. With scripting, reload in place
  // so that even a fragment unknown to the worker survives being offline.
  // The policy below permits only this fixed handler, checked by the tests.
  const html = `<!doctype html><html lang="${language}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>${title} · Bernie Leung</title>
<style>
:root { color-scheme: light dark; font: 100%/1.6 -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
  --paper: #fafafc; --ink: #191a1d; --muted: #51525a; --accent: #aa112d; --button: white; }
* { box-sizing: border-box; }
body { display: grid; place-items: center; margin: 0; min-height: 100vh; min-height: 100svh; background: var(--paper); color: var(--ink); }
main { width: min(100%, 33rem); padding: clamp(1.25rem, 6vw, 3rem); overflow-wrap: anywhere; }
header { display: flex; align-items: center; gap: .825rem; line-height: 1.25; }
b { display: block; font-size: 1.125rem; letter-spacing: -.02em; }
small { font-size: .6875rem; color: var(--muted); font-weight: 550; letter-spacing: .15em; text-transform: uppercase; }
svg { flex: none; width: 2.5rem; height: 2.5rem; color: var(--accent); }
h1 { font-size: clamp(1.7rem, 6vw, 2.55rem); margin: 2rem 0 .85rem; line-height: 1.2; letter-spacing: -.035em; text-wrap: balance; }
p { color: var(--muted); margin: 0 0 1.55rem; text-wrap: pretty; }
a { display: inline-flex; align-items: center; min-height: 48px; padding: .55rem 1.5rem; border-radius: 2rem;
  background: var(--accent); color: var(--button); font-weight: 600; text-decoration: none; border: 1px solid transparent; }
a:hover { text-decoration: underline; } a:focus-visible { outline: 3px solid CanvasText; outline-offset: 4px; }
a[aria-busy] { cursor: progress; }
a[aria-busy]::before { content: ""; width: .95em; height: .95em; border-radius: 50%; margin-right: .6em;
  border: 2px solid currentColor; border-right-color: transparent; }
[role=status] { min-height: 3em; font-size: .875rem; line-height: 1.5; margin: .85rem 0 0; }
@media (prefers-reduced-motion: no-preference) {
  a[aria-busy]::before { animation: wait .85s linear infinite; }
  @keyframes wait { to { transform: rotate(1turn); } }
}
@media (prefers-color-scheme: dark) {
  :root { --paper: #141417; --ink: #fafafa; --muted: #cbcbd1; --accent: #ff8393; --button: #201318; }
}
@media (max-height: 440px) {
  main { padding-block: .875rem; width: min(100%, 44rem); }
  h1 { margin: .85rem 0 .25rem; font-size: 1.55rem; }
  p { margin-bottom: .8rem; } [role=status] { margin-top: .5rem; min-height: 1.5em; }
}
</style></head><body><main>
<header lang="en"><svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true">
<rect x="7" y="16" width="26" height="21" rx="6"/><path d="M12 16v-5a8 8 0 0 1 16 0v5M20 25v4"/></svg>
<div><b>Bernie Leung</b><small>Lunar Vow United</small></div></header>
<h1>${title}</h1><p>${hint}</p><a href="">${retry}</a>
<p role="status" data-loading="${loading}" data-connected="${connected}"></p>
</main>
<script>
const link=document.querySelector("a"),statusLine=document.querySelector("[role=status]");
let timer;
function reset(text=""){
  clearTimeout(timer);
  link.removeAttribute("aria-busy");
  statusLine.textContent=text;
}
link.addEventListener("click",event=>{
  event.preventDefault();
  if(link.hasAttribute("aria-busy"))return;
  link.setAttribute("aria-busy","true");
  statusLine.textContent=statusLine.dataset.loading;
  timer=setTimeout(reset,10000);
  location.reload();
});
addEventListener("online",()=>{if(!link.hasAttribute("aria-busy"))reset(statusLine.dataset.connected)});
addEventListener("offline",()=>reset());
addEventListener("pageshow",event=>{if(event.persisted)reset()});
</script></body></html>`;
  return response(html, 503, "text/html; charset=utf-8", head, {
    "X-Portfolio-Locked": "1",
    "Content-Security-Policy": "default-src 'none'; script-src 'sha256-bgbNapom4DW8Q2LnOEjrUbiBPDCJ1zZnhJ+lRkCbfTE='; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'",
    "Referrer-Policy": "no-referrer",
  });
}

// All concurrent locked navigations use the very same public document.
// Share only an in-flight request. Never persist a response or a failure.
let entrance = null;
async function fetchEntrance() {
  // A stalled response here would hold every locked tab on its cover.
  // Limit only this small, public HTML request, including the body read.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const source = await fetch(new URL("index.html", base), {
      cache:"no-store", credentials:"same-origin", redirect:"error", signal:controller.signal
    });
    if (source.status !== 200 || !/^text\/html(?:\s*;|$)/i.test(source.headers.get("Content-Type") || "")) {
      controller.abort();
      throw new Error("Gate unavailable");
    }
    // Some interrupted connections return a blank or partial page with a
    // successful status. Keep the local reload link usable in that case.
    const body = await source.arrayBuffer();
    const html = new TextDecoder("utf-8", {fatal:true}).decode(body);
    if (!html.includes("data-protected-gate") || !html.includes('id="gate-challenge"') ||
        !html.includes("protected-unlock.js") || !html.includes("</html>")) {
      throw new Error("Incomplete gate");
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}
async function gate(request, head) {
  try {
    entrance ||= fetchEntrance().finally(() => { entrance = null; });
    const body = await entrance;
    return response(body, 200, "text/html; charset=utf-8", head, {"X-Portfolio-Locked":"1"});
  } catch {
    return offlineGate(request, head);
  }
}

// The earlier page router moves every stylesheet on every visit. WebKit
// unloads and refetches those sheets, briefly exposing the default layout.
// Match individual statements and leave other editions untouched.
function fitPortfolioRouter(bytes) {
  const source = new TextDecoder().decode(bytes);
  if (!source.includes("function applyHead(parsed, styles)") ||
      !source.includes("const keep = new Set(styles);") ||
      !source.includes("window.PORTFOLIO_PAGES =") ||
      !source.includes("function assetURL(value)")) return bytes;
  const reorder = `document.querySelectorAll('link[rel="stylesheet"]').forEach(link => { link.media = keep.has(link) ? "all" : "not all"; });
    styles.forEach(link => document.head.append(link));`;
  // WebKit can defer link.media changes until the following frame. Activate
  // an already parsed sheet through its MediaList at the page swap, then use
  // sheet.disabled on later visits. Never apply a new chapter to the old DOM.
  const stable = `document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
      const active = keep.has(link);
      if (active && link.media === "not all") {
        const media = link.sheet?.media;
        if (!media) link.media = "all";
        else if (media.mediaText !== "all") media.mediaText = "all";
      }
      if (link.sheet) {
        if (link.sheet.disabled === active) link.sheet.disabled = !active;
      } else if (!active && link.media !== "not all") link.media = "not all";
    });
    {
      let before = null;
      for (let i = styles.length - 1; i >= 0; i--) {
        const link = styles[i];
        if (link.parentNode !== document.head || (before && !(link.compareDocumentPosition(before) & Node.DOCUMENT_POSITION_FOLLOWING))) {
          document.head.insertBefore(link, before);
        }
        before = link;
      }
    }`;
  let result = source.replace(reorder, stable);

  // A newly encountered chapter sheet also needs to stay connected. Load it
  // in cascade order while its media is still inactive. Moving it after load
  // briefly removes its rules in WebKit, changing the height of the new page.
  const loader = 'function loadStyle(href) {';
  const append = 'if (!existing) document.head.append(link);';
  if (result !== source && source.includes(loader) && source.includes(append) &&
      source.includes('link.href = href; link.media = "not all";') &&
      source.includes('const styles = await Promise.all(styleURLs.map(loadStyle));')) {
    result = result.replace(loader, 'function loadStyle(href, index, order) {')
      .replace(append, `if (!existing) {
          const later = new Set(order?.slice(index + 1));
          const next = [...document.head.querySelectorAll('link[rel="stylesheet"]')].find(item => later.has(item.href));
          document.head.insertBefore(link, next || null);
        }`);
  }

  // WebKit can terminate this older router's tab while swapping a sequence
  // of full-page snapshots, even between two text chapters. Use the router's
  // own fade/slide on WebKit and for live canvases. This only affects the
  // matched snapshot branch. The page loader and reduced motion stay intact.
  const capture = 'else if (animate && typeof document.startViewTransition === "function") {';
  if (source.includes("const parsed = parsePage(await getPage(url), url);") &&
      source.includes("activeTransition = document.startViewTransition(commit);") &&
      source.includes('routeAnimation = document.querySelector("main")?.animate(')) {
    result = result.replace(capture, `else if (animate && typeof document.startViewTransition === "function" &&
          window.navigator?.vendor !== "Apple Computer, Inc." &&
          !document.querySelector(".skills-console [data-lore-canvas]") &&
          !parsed.querySelector(".skills-console [data-lore-canvas]")) {`);
  }

  // The first router predates the document-level session module. It needs
  // the existing registration to attach the lock button to a replaced footer.
  // A new script always goes through the router's original assetURL check.
  const strict = '!url.pathname.startsWith(root.pathname + "assets/")) throw new Error("Unexpected page asset")';
  const lookup = `[...parsed.querySelectorAll('script[src]')].map(script => assetURL(script.getAttribute("src")))`;
  if (source.includes(strict) && source.includes("const loadedScripts = new Set(") &&
      source.includes("const modules = new Map(") && source.includes("modules.get(src)")) {
    const existing = `[...parsed.querySelectorAll('script[src]')].map(script => {
        const value = script.getAttribute("src");
        const registered = ${JSON.stringify(sessionAsset.href)};
        if (value === ${JSON.stringify(sessionAsset.pathname + sessionAsset.search)} &&
            loadedScripts.has(registered) && modules.has(registered)) return registered;
        return assetURL(value);
      })`;
    result = result.replace(lookup, () => existing);
  }

  // Even a video with no source can keep an entire DOMParser document
  // alive in Chromium. This router validates a copy, then parses another
  // copy to import into the live page. Release media from both inert
  // copies, including cancelled and failed visits. Never touch live media.
  const parse = 'function parsePage(source, url) {\n    const parsed = new DOMParser().parseFromString(source, "text/html");';
  const invalid = 'if (!parsed.querySelector("main") || parsed.body.dataset.page !== pageName(url))';
  const reject = 'throw new Error("Unexpected page response");';
  const check = 'parsePage(source, url); return source;';
  const start = 'try {\n      const parsed = parsePage(await getPage(url), url);';
  const end = '} finally {\n      if (ticket === sequence) { preparing = false; busy(false);';
  const clone = 'document.body.replaceChildren(...[...parsed.body.childNodes].map(node => document.importNode(node, true)));';
  if ([parse, invalid + ' ' + reject, check, start, clone, end].every(marker => source.includes(marker))) {
    result = result.replace(parse, `function releaseParsedMedia(parsed) {
    if (parsed?.defaultView === null) {
      for (const media of parsed.querySelectorAll("audio,video")) media.remove();
    }
  }
  ${parse}`)
      .replace(invalid + ' ' + reject, `${invalid} { releaseParsedMedia(parsed); ${reject} }`)
      .replace(check, 'releaseParsedMedia(parsePage(source, url)); return source;')
      .replace(start, 'let parsed;\n    try {\n      parsed = parsePage(await getPage(url), url);')
      .replace(end, '} finally {\n      releaseParsedMedia(parsed);\n      if (ticket === sequence) { preparing = false; busy(false);');
  }
  return result === source ? bytes : result;
}

// Adapt only the original, fixed-budget point renderer in the existing
// publication. Keep the source private and leave other renderer versions alone.
function fitSkillScene(bytes) {
  const source = new TextDecoder().decode(bytes);
  const budget = "const desired = mobile.matches ? 6500 : 18000;";
  const scale = "const scale = ringSize * .29;";
  const measure = "const rect = canvas.getBoundingClientRect();";
  const phoneCentre = "Math.min(220, height * .512)";
  if (![budget, scale, phoneCentre, measure].every(marker => source.includes(marker))) return bytes;

  // A 15% increase in size covers 32% more area. Add 50% more surface
  // samples and reduce the jitter to retain the finer edges during rotation.
  // Fit the widest rotor sweep inside the stage on narrower viewports.
  return source.replace(budget, "const desired = mobile.matches ? 9750 : 27000;")
    .replace(measure, `canvas.closest(".skills-console")?.classList.add("skills-fitted");
    ${measure}`)
    .replace("const grain = i % 23 === 0 ? .08 : .012;", "const grain = i % 23 === 0 ? .06 : .008;")
    .replace(scale, `const wide = active === 5;
    const limit = small ? (wide ? .78 : .85) : innerWidth <= 1000 ? (wide ? .38 : .45) : (wide ? .45 : .52);
    const scale = .29 * Math.min(ringSize * 1.15, width * limit, height * .84);`)
    .replace(phoneCentre, "height * .5");
}

const skillHook = "canvas.style.touchAction = 'pan-y';";
function acceptsSkillProgram(fitted) {
  return typeof fitted === "string" && fitted.includes(skillHook) &&
    fitted.includes("function makeScene(index, total)") &&
    fitted.includes('register("skills-lore-scene"') && fitted.includes("const themes =");
}

const skillProgramURL = new URL("assets/skill-particles.js?v=3", base);
const skillProgramTimeout = 10000;
async function downloadSkillProgram(retry) {
  const caller = retry?.signal;
  if (caller?.aborted) return "";
  // Keep both cancellation paths on browsers without AbortSignal.any
  // or AbortSignal.timeout. Include the response body in the deadline.
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, skillProgramTimeout);
  caller?.addEventListener("abort", abort, {once:true});
  try {
    const response = await fetch(retry || skillProgramURL, {
      cache:retry ? "reload" : "no-cache", signal:controller.signal
    });
    const code = response.ok ? await response.text() : "";
    if (!controller.signal.aborted && code.startsWith("// LVP2 ") && code.includes("function installSkillParticles(") &&
        code.includes("installSkillParticles.version = 3;")) return code;
  } catch { /* A scene request after a failed warm-up can try again. */ }
  finally {
    clearTimeout(timer);
    caller?.removeEventListener("abort", abort);
  }
  return "";
}

// Soft navigation waits for the stylesheet before requesting the scene.
// Share that short lead with the scene request, even when the CSS finishes
// first. A new archive or a later scene load always revalidates the program.
const skillPrograms = new WeakMap();
async function skillProgram(bytes, preparing = false) {
  const bundled = prepared.get(files)?.get("assets/skill-particles.js");
  if (bundled) return new TextDecoder().decode(bundled.data);
  let entry = skillPrograms.get(bytes);
  if (!entry || entry.expires <= Date.now() || (!preparing && entry.used)) {
    entry = {download:downloadSkillProgram(), expires:Date.now() + skillProgramTimeout, used:false};
    skillPrograms.set(bytes, entry);
  }
  const code = await entry.download;
  if (!code) entry.expires = 0;
  if (!preparing) entry.used = true;
  return code;
}

// Only extend the known, decrypted Skills renderer. Keep its route and
// registration, but never fall through to the old geometry on a slow network.
async function skillsRenderer(bytes) {
  const fitted = fitSkillScene(bytes);
  if (!acceptsSkillProgram(fitted)) return fitted;
  // The router can mount this registration again after an in-page retry
  // has successfully loaded the standalone renderer.
  const code = await skillProgram(bytes);
  const renderer = code ? code + "\n  if (installSkillParticles(scope, canvas, ctx, themes)) return;\n" :
    `if (window.installSkillParticles?.version === 3 &&
      window.installSkillParticles(scope, canvas, ctx, themes)) return;`;
  return fitted.replace(skillHook, () => renderer + `
  canvas.closest(".skills-console")?.classList.add("skills-fitted");
  canvas.dataset.pointSource = "skill";
  canvas.dataset.phase = "error";
  canvas.dataset.model = "error";
  canvas.mountSkillParticles = install => install(scope, canvas, ctx, themes);
  scope.cleanup(() => { delete canvas.mountSkillParticles; });
  return;
  ` + skillHook);
}

// No gallery secrets are entries in the virtual file system. A non-exportable
// key belongs to one unlocked Map only. A lock or another unlock invalidates
// pending responses, even if their network requests have just completed.
const libraryKeys = new WeakMap();
const libraryAsset = /^assets\/library\/(?:catalog|[a-f0-9]{24})\.bin$/;
async function libraryResponse(request, path, head) {
  const session = files, key = libraryKeys.get(session);
  const unavailable = status => response("Gallery unavailable", status, "text/plain; charset=utf-8", head);
  if (!key) return unavailable(404);
  const catalog = path === "assets/library/catalog.bin";
  const limit = catalog ? 512 * 1024 : 2 * 1024 * 1024;
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 15000);
  request.signal?.addEventListener("abort", abort, {once:true});
  try {
    // Discard the caller's headers, query string and credentials. Only the
    // encrypted bytes can enter the HTTP cache. Each path is authenticated.
    const source = await fetch(new URL(path, base), {
      credentials:"omit", redirect:"error", referrerPolicy:"no-referrer",
      cache:catalog ? "no-store" : new URL(request.url).search === "?retry=1" ? "reload" : "default",
      signal:controller.signal
    });
    if (session !== files) return unavailable(401);
    if (source.status !== 200 || Number(source.headers.get("Content-Length")) > limit) return unavailable(503);
    const bytes = new Uint8Array(await source.arrayBuffer());
    if (session !== files) return unavailable(401);
    const item = await unsealResource(key,path,bytes);
    if (session !== files || controller.signal.aborted) return unavailable(401);
    return preparedResponse(request,item,head);
  } catch {
    return unavailable(session === files ? 503 : 401);
  } finally {
    clearTimeout(timer);
    request.signal?.removeEventListener("abort", abort);
  }
}

async function handle(request, path) {
  const head = request.method === "HEAD";
  const available = prepared.get(files)?.get(path);
  if (available) return preparedResponse(request,available,head);
  // Public bootstrap code and ciphertext can never be shadowed by archive data.
  if (bootstrap.has(path)) return fetch(request, {cache:"no-store"});
  // Legacy entry links still resolve through the gate, even in an active session.
  if (path === "unlock.html") return gate(request, head);
  if (files !== null) {
    if (path === "assets/skill-particles.js") {
      if (head || request.destination !== "script" || new URL(request.url).searchParams.get("v") !== "3") {
        return fetch(request, {cache:"reload"});
      }
      // An abandoned script tag can keep a stalled request alive. Enforce
      // the same deadline and version check through the last byte on retry.
      const code = await downloadSkillProgram(request);
      return code ? response(code, 200, "text/javascript; charset=utf-8", false) :
        response("Renderer unavailable", 503, "text/plain; charset=utf-8", false);
    }
    if (libraryAsset.test(path)) return libraryResponse(request, path, head);
    if (packedModel.test(path)) return fetch(request);
    const file = files.get(path);
    if (!file) return response("Not found", 404, "text/plain; charset=utf-8", head);
    if (/^(?:audio|video)\//i.test(file.type)) return mediaResponse(request, file, head);
    let body = file.data;
    if (!head && path === "assets/navigation.js") body = fitPortfolioRouter(body);
    if (!head && path === "assets/skills-lore-scene.js") body = await skillsRenderer(body);
    if (/\.html$/i.test(path) || /^text\/html(?:;|$)/i.test(file.type)) {
      const source = new TextDecoder("utf-8", {fatal:true}).decode(body);
      const style = name => `<link rel="stylesheet" href="${new URL("assets/" + name, base).pathname}">`;
      const script = file => `<script src="${new URL(file, base).pathname}" defer></script>`;
      // The router prepares the destination's head before swapping content.
      // Other chapters never download the simulator just to display a loader.
      const library = path === "about.html" && libraryKeys.has(files);
      const workshop = path === "stem.html";
      const skills = path === "skills.html";
      const portfolio = isChapter(path);
      const chapters = ["experience.html","education.html","projects.html","contact.html"].includes(path);
      const film = ["photography.html","equipment.html","stem.html"].includes(path);
      const pictures = film || ["index.html","experience.html","education.html","projects.html"].includes(path);
      const session = `<script src="${sessionAsset.pathname + sessionAsset.search}" defer></script>`;
      // Install the history guard before the deferred router. Window-level
      // popstate listeners can otherwise process the same traversal twice.
      // Leave unrelated documents and unrecognised script names alone.
      const end = Math.max(0, source.search(/<\/head\s*>/i));
      const router = portfolio ? source.slice(0, end).search(
        /<script\b[^>]*\ssrc\s*=\s*["'](?:[^"'<>\s]*\/)?assets\/navigation\.js(?=["'?#])/i
      ) : -1;
      // A direct visit can start both files before the deferred media
      // controller runs. Soft visits prepare their own selected route.
      const reference = (name, type) =>
        `<link rel="preload" as="${type}" href="${new URL("assets/reference-" + name, base).pathname}?v=references-1">`;
      const hints = film && request.mode === "navigate"
        ? reference("media.css", "style") + reference(path.replace(/\.html$/, ".js"), "script") : "";
      const additions = style("industrial.css") + style("transition-loading.css") +
        (portfolio ? style("portfolio-tools.css") : "") +
        (pictures ? style("portfolio-viewer.css") : "") +
        (library ? style("game-library.css") : "") +
        (skills ? style("skill-view.css") : "") +
        (workshop ? style("flight-lab.css") : "") +
        (router < 0 ? session : "") +
        `<script src="${new URL("assets/protected-ui.js", base).pathname}?v=clarity-1" defer></script>` +
        (portfolio ? script("assets/portfolio-finder.js") : "") +
        (chapters ? script("assets/chapter-tools.js") : "") +
        (pictures ? script("assets/portfolio-viewer.js") : "") +
        (film ? script("assets/reference-film.js") : "") +
        (library ? script("assets/game-library.js") : "") +
        (skills ? script("assets/skill-view.js") : "") +
        (workshop ? script("assets/flight-engine.js") + script("assets/flight-lab.js") : "") +
        `<script src="${new URL("assets/protected-media.js", base).pathname}?v=references-1" defer></script>` +
        (portfolio ? style("portfolio-layout.css") + script("assets/portfolio-layout.js") : "") + hints;
      const headWithGuard = router < 0 ? source.slice(0, end) : source.slice(0, router) + session + source.slice(router, end);
      body = headWithGuard + additions + source.slice(end);
    }
    return response(body, 200, file.type, head);
  }
  if (request.mode === "navigate") return gate(request, head);
  if (shells.has(path)) {
    const source = await fetch(request, {cache:"no-store"});
    const headers = new Headers(source.headers);
    headers.set("Cache-Control", "no-store");
    headers.set("X-Portfolio-Locked", "1");
    return new Response(head ? null : source.body, {status:source.status, statusText:source.statusText, headers});
  }
  return response("Portfolio locked", 401, "text/plain; charset=utf-8", head, {"X-Portfolio-Locked":"1"});
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" && request.method !== "HEAD") return;
  const url = new URL(request.url);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  const path = pathFor(url);
  // Pass only the precise, outstanding retry through to the network. Every
  // other request still goes through normal (including locked) routing.
  const read = windowReads.get(url.href);
  if (read && read.id === event.clientId && request.method === "GET" &&
      request.mode === "same-origin" && request.credentials === "omit" && !request.destination) {
    windowReads.delete(url.href);
    return;
  }
  // Even range and image requests use the verified, session-local copies.
  // Handle these before the legacy browser-native streaming paths below.
  if (prepared.get(files)?.has(path)) {
    event.respondWith(handle(request,path));
    return;
  }
  if (path === "assets/skill-view.css" && request.method === "GET" && request.destination === "style" &&
      url.pathname === base.pathname + path) {
    const scene = files?.get("assets/skills-lore-scene.js");
    if (scene && acceptsSkillProgram(fitSkillScene(scene.data))) event.waitUntil(skillProgram(scene.data, true));
  }
  // Preserve the browser's byte ranges and native buffering for the three
  // public films. Rebuilding a no-cors request can discard its Range header.
  // Private films still use the in-memory archive and mediaResponse.
  if (bootstrap.has(path) && path.endsWith(".mp4")) return;
  // Only canonical public artwork can reuse the browser's ordinary HTTP
  // cache. Keep scripts, the archive and every private image on handle().
  if (request.method === "GET" && request.destination === "image" && bootstrap.has(path) &&
      /\.(?:jpg|webp|svg)$/.test(path) && url.pathname === base.pathname + path &&
      !url.search && !request.headers.has("range")) return;
  // While unlocked, allow the browser to cancel an in-flight model request
  // when its chapter closes. Forwarding a cancelled stream through respondWith
  // produces a spurious network failure in Firefox. Locked requests still go
  // through handle(), as do HEAD requests and all non-canonical paths.
  if (files !== null && request.method === "GET" && packedModel.test(path) && url.pathname === base.pathname + path) return;
  event.respondWith(path === null ? Promise.resolve(response("Not found", 404, "text/plain; charset=utf-8", request.method === "HEAD")) : handle(request, path));
});

// Publication: 3bfb3db011ba77156feb67c7a74ce35dcbd9797fca2a350fde85022047794738
