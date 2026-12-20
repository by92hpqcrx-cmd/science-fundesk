"use strict";

// The order of each list matches the zodiac signs in app.js.
// Portrait key, name, role, region (where applicable), birth date and biography.
const idolExamples = [
  ["karina", "KARINA", "aespa", "韓國", "2000-04-11", "https://smart.mnetjp.com/profile/caHYrF6fPuNR2Vn6dJNUQP"],
  ["minju", "MINJU", "ILLIT", "韓國", "2004-05-11", "https://beliftlab.com/artist/profile/ILLIT?lang=en"],
  ["he-junlin", "賀峻霖", "時代少年團", "中國大陸", "2004-06-15", "https://www.iq.com/actor-info/%E8%B4%BA%E5%B3%BB%E9%9C%96-he-junlin-234472805?lang=zh_cn"],
  ["sunoo", "SUNOO", "ENHYPEN", "韓國", "2003-06-24", "https://beliftlab.com/artist/profile/enhypen"],
  ["wang-yibo", "王一博", "UNIQ 出道", "中國大陸", "1997-08-05", "https://www.iq.com/actor-info/%E7%8E%8B%E4%B8%80%E5%8D%9A-yibo-233528105?lang=zh_cn"],
  ["wonyoung", "張員瑛", "IVE", "韓國", "2004-08-31", "https://ive-official.com/member/wonyoung/"],
  ["meng-meiqi", "孟美岐", "曾為火箭少女101成員", "中國大陸", "1998-10-15", "https://www.iq.com/actor-info/%E5%AD%9F%E7%BE%8E%E5%B2%90-meng-mei-qi-237701805?lang=zh_cn"],
  ["roy-wang", "王源", "TFBOYS", "中國大陸", "2000-11-08", "https://www.iq.com/actor-info/%E7%8E%8B%E6%BA%90-roy-215936505?lang=zh_cn"],
  ["ma-jiaqi", "馬嘉祺", "時代少年團", "中國大陸", "2002-12-12", "https://www.iq.com/actor-info/%E9%A9%AC%E5%98%89%E7%A5%BA-ma-jiaqi-213150005?lang=zh_cn"],
  ["winter", "WINTER", "aespa", "韓國", "2001-01-01", "https://aespa-official.jp/"],
  ["wu-xuanyi", "吳宣儀", "曾為火箭少女101成員", "中國大陸", "1995-01-26", "https://www.iq.com/actor-info/%E5%90%B3%E5%AE%A3%E5%84%80-betty-wu-237701605?lang=zh_tw"],
  ["beomgyu", "BEOMGYU", "TOMORROW X TOGETHER", "韓國", "2001-03-13", "https://txt-official.jp/profile/BEOMGYU"]
];

const historyExamples = [
  ["chaplin", "卓別林", "默片演員與導演", "1889-04-16", "https://zh.wikipedia.org/wiki/查理·卓别林"],
  ["nightingale", "南丁格爾", "現代護理先驅", "1820-05-12", "https://zh.wikipedia.org/wiki/弗洛伦斯·南丁格尔"],
  ["carson", "瑞秋．卡森", "海洋生物學家、《寂靜的春天》作者", "1907-05-27", "https://home.nps.gov/people/rachel-carson.htm"],
  ["mandela", "曼德拉", "反種族隔離領袖、南非前總統", "1918-07-18", "https://zh.wikipedia.org/wiki/纳尔逊·曼德拉"],
  ["earhart", "艾蜜莉亞．厄哈特", "首位獨自飛越大西洋的女性飛行員", "1897-07-24", "https://zh.wikipedia.org/wiki/阿梅莉亚·埃尔哈特"],
  ["teresa", "德蕾莎修女", "創辦仁愛傳教修女會", "1910-08-26", "https://zh.wikipedia.org/wiki/德蕾莎修女"],
  ["gandhi", "甘地", "推動非暴力運動的印度獨立領袖", "1869-10-02", "https://zh.wikipedia.org/wiki/圣雄甘地"],
  ["curie", "居禮夫人", "研究放射性，兩度獲諾貝爾獎", "1867-11-07", "https://zh.wikipedia.org/wiki/玛丽·居里"],
  ["disney", "華特．迪士尼", "美國動畫製作先驅", "1901-12-05", "https://zh.wikipedia.org/wiki/华特·迪士尼"],
  ["king", "馬丁．路德．金恩", "美國民權運動領袖", "1929-01-15", "https://zh.wikipedia.org/wiki/马丁·路德·金"],
  ["darwin", "達爾文", "提出天擇演化理論的博物學家", "1809-02-12", "https://zh.wikipedia.org/wiki/查尔斯·达尔文"],
  ["einstein", "愛因斯坦", "發展相對論的物理學家", "1879-03-14", "https://zh.wikipedia.org/wiki/阿尔伯特·爱因斯坦"]
];

const portraitCredits = {
  "karina": {"author": "sublimitas viii", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:241019_aespa_Karina_@_2024_K-WONDER_CONCERT_IN_TAOYUAN.jpg"},
  "minju": {"author": "K-POPIT 케이팝잇", "license": "CC BY 3.0", "licenseUrl": "https://creativecommons.org/licenses/by/3.0", "source": "https://commons.wikimedia.org/wiki/File:ILLIT_Minju_at_Canada_Goose_Photo_Call.png"},
  "he-junlin": {"author": "Cancerian影影", "license": "CC BY 2.5", "licenseUrl": "https://creativecommons.org/licenses/by/2.5", "source": "https://commons.wikimedia.org/wiki/File:%E5%85%84%EF%BC%88fu%EF%BC%89%E5%BC%9F%EF%BC%88zi%EF%BC%89%E6%84%9F%E5%8D%81%E8%B6%B3_(TF%E5%AE%B6%E6%97%8F_%E8%B4%BA%E5%B3%BB%E9%9C%96_%E4%B8%81%E7%A8%8B%E9%91%AB)_(cropped).jpg"},
  "sunoo": {"author": "mang2goon", "license": "CC BY 3.0", "licenseUrl": "https://creativecommons.org/licenses/by/3.0", "source": "https://commons.wikimedia.org/wiki/File:SUNOO_(ENHYPEN)_220624.jpg"},
  "wang-yibo": {"author": "Aco", "license": "CC BY 2.5", "licenseUrl": "https://creativecommons.org/licenses/by/2.5", "source": "https://commons.wikimedia.org/wiki/File:%E7%8E%8B%E4%B8%80%E5%8D%9A.jpg"},
  "wonyoung": {"author": "K-POPIT 케이팝잇", "license": "CC BY 3.0", "licenseUrl": "https://creativecommons.org/licenses/by/3.0", "source": "https://commons.wikimedia.org/wiki/File:241124_%EC%95%84%EC%9D%B4%EB%8D%94_%ED%8F%AC%ED%86%A0%EC%BD%9C_%EC%95%84%EC%9D%B4%EB%B8%8C(IVE)_%EC%9E%A5%EC%9B%90%EC%98%81_05.jpg"},
  "meng-meiqi": {"author": "银游梦想家", "license": "CC BY 2.5", "licenseUrl": "https://creativecommons.org/licenses/by/2.5", "source": "https://commons.wikimedia.org/wiki/File:2019%E7%81%AB%E7%AE%AD%E5%B0%91%E5%A5%B3101%E9%A3%9E%E8%A1%8C%E6%BC%94%E5%94%B1%E4%BC%9A_LIGHT%C2%B7%E5%8C%97%E4%BA%AC%E7%AB%99_%E5%AD%9F%E7%BE%8E%E5%B2%90_1_(cropped).jpg"},
  "roy-wang": {"author": "王源台灣首站", "license": "CC BY-SA 3.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0", "source": "https://commons.wikimedia.org/wiki/File:ROYWANG20201230.jpg"},
  "ma-jiaqi": {"author": "Jessie_Nuna", "license": "CC BY 2.5", "licenseUrl": "https://creativecommons.org/licenses/by/2.5", "source": "https://commons.wikimedia.org/wiki/File:%E7%B2%89%E4%B8%9D%E5%98%89%E5%B9%B4%E5%8D%8E_TF%E7%BB%83%E4%B9%A0%E7%94%9F_%E9%A9%AC%E5%98%89%E7%A5%BA_%E9%AB%98%E6%B8%85.jpg"},
  "winter": {"author": "snow plumflower", "license": "CC BY-SA 2.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0", "source": "https://commons.wikimedia.org/wiki/File:250315-16_aespa_Winter_01.jpg"},
  "wu-xuanyi": {"author": "Weibo User dreamcatcher丨吴宣仪", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Wu_Xuanyi.jpg"},
  "beomgyu": {"author": "Kinocine", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Beomgyu1_(cropped).jpg"},
  "chaplin": {"author": "Strauss-Peyton Studio", "license": "公有領域", "licenseUrl": "", "source": "https://commons.wikimedia.org/wiki/File:Charlie_Chaplin_portrait_Getty_1739411952.jpg"},
  "nightingale": {"author": "Henry Hering (1814-1893)", "license": "公有領域", "licenseUrl": "", "source": "https://commons.wikimedia.org/wiki/File:Florence_Nightingale_(H_Hering_NPG_x82368).jpg"},
  "carson": {"author": "U.S. Fish and Wildlife Service", "license": "公有領域", "licenseUrl": "", "source": "https://commons.wikimedia.org/wiki/File:Rachel-Carson.jpg"},
  "mandela": {"author": "Kingkongphoto & www.celebrity-photos.com from Laurel", "license": "CC BY-SA 2.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0", "source": "https://commons.wikimedia.org/wiki/File:Nelson_Mandela_1994.jpg"},
  "earhart": {"author": "Underwood & Underwood (active 1880 – c. 1950)[1]", "license": "公有領域", "licenseUrl": "", "source": "https://commons.wikimedia.org/wiki/File:Amelia_Earhart_standing_under_nose_of_her_Lockheed_Model_10-E_Electra,_small_(cropped).jpg"},
  "teresa": {"author": "Kingkongphoto & www.celebrity-photos.com from Laurel Maryland, USA", "license": "CC BY-SA 2.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0", "source": "https://commons.wikimedia.org/wiki/File:Mother_Teresa_1.jpg"},
  "gandhi": {"author": "Elliott & Fry", "license": "公有領域", "licenseUrl": "", "source": "https://commons.wikimedia.org/wiki/File:Mahatma-Gandhi,_studio,_1931.jpg"},
  "curie": {"author": "Henri Manuel", "license": "公有領域", "licenseUrl": "", "source": "https://commons.wikimedia.org/wiki/File:Marie_Curie_c._1920s.jpg"},
  "disney": {"author": "Boy Scouts of America", "license": "公有領域", "licenseUrl": "", "source": "https://commons.wikimedia.org/wiki/File:Walt_Disney_1946_(cropped2).JPG"},
  "king": {"author": "Yoichi Okamoto", "license": "公有領域", "licenseUrl": "", "source": "https://commons.wikimedia.org/wiki/File:Martin_Luther_King,_Jr._and_Lyndon_Johnson_(cropped).jpg"},
  "darwin": {"author": "Charles_Darwin_seated.jpg: Henry Maull (1829–1914) and John Fox (1832–1907) (Maull & Fox) [3] derivative work: Beao", "license": "公有領域", "licenseUrl": "", "source": "https://commons.wikimedia.org/wiki/File:Charles_Darwin_seated_crop.jpg"},
  "einstein": {"author": "Photograph by Orren Jack Turner, Princeton, N.J. Modified with Photoshop by PM_Poon and later by Dantadd.", "license": "公有領域", "licenseUrl": "", "source": "https://commons.wikimedia.org/wiki/File:Albert_Einstein_Head.jpg"}
};
