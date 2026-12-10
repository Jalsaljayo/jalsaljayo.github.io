// ============================================================================
// 메이드보카 (MadeVoca) 수능 국어 독서(비문학) 필수 어휘 100선 퀴즈 모듈 (quiz-pool-100.js)
// - 인문·철학(25) / 사회·경제·법(25) / 과학·기술(25) / 예술·독서·논리(25) 4대 영역 균형 구성
// - 4가지 다변화 퀴즈(뜻 맞히기 · 지문 빈칸 채우기 · 유의어 찾기 · 반의어 찾기) 100% 완벽 호환
// ============================================================================
(function () {
  'use strict';

  const CSAT_QUIZ_POOL_100 = [
  {
    "id": "CSAT_001",
    "category": "인문·철학",
    "word": "사유",
    "meaning": "대상의 본질이나 이치를 개념적으로 깊이 생각하여 헤아림.",
    "sourceSentence": "철학적 사유는 당연하게 여기던 일상의 통념에 질문을 던지는 데서 출발한다.",
    "synonyms": "사색, 사고, 숙고",
    "antonyms": "맹종, 무비판",
    "isCsatPool": true
  },
  {
    "id": "CSAT_002",
    "category": "인문·철학",
    "word": "관조",
    "meaning": "고요한 마음으로 사물이나 현상을 한걸음 물러서서 차분히 비추어 살핌.",
    "sourceSentence": "시인은 감정의 동요를 가라앉히고 저물어 가는 산사의 풍경을 담담하게 관조하였다.",
    "synonyms": "응시, 달관, 정관",
    "antonyms": "몰입, 집착",
    "isCsatPool": true
  },
  {
    "id": "CSAT_003",
    "category": "인문·철학",
    "word": "당위",
    "meaning": "마땅히 그렇게 하거나 되어야 하는 도덕적·규범적 도리.",
    "sourceSentence": "흄은 있는 그대로의 사실 명제에서 곧바로 도덕적 당위 명제를 이끌어 낼 수 없다고 보았다.",
    "synonyms": "도리, 책무, 의무",
    "antonyms": "일탈, 방임",
    "isCsatPool": true
  },
  {
    "id": "CSAT_004",
    "category": "인문·철학",
    "word": "보편",
    "meaning": "시대나 장소를 가리지 않고 모든 것에 두루 미치거나 공통으로 해당됨.",
    "sourceSentence": "인권은 특정 국가의 시민에게만 한정되지 않고 인류 전체에 적용되는 보편 가치를 지닌다.",
    "synonyms": "공통, 일반",
    "antonyms": "특수, 개별",
    "isCsatPool": true
  },
  {
    "id": "CSAT_005",
    "category": "인문·철학",
    "word": "귀납",
    "meaning": "여러 개별적인 관찰 사실들로부터 일반적인 원리나 법칙을 이끌어 냄.",
    "sourceSentence": "수많은 실험 사례를 모아 공통된 규칙을 찾아내는 귀납 추론은 경험 과학의 핵심 토대이다.",
    "synonyms": "종합화, 일반화",
    "antonyms": "연역, 분석",
    "isCsatPool": true
  },
  {
    "id": "CSAT_006",
    "category": "인문·철학",
    "word": "연역",
    "meaning": "이미 참으로 인정된 일반 원리로부터 개별적인 결론을 논리적으로 이끌어 냄.",
    "sourceSentence": "전제가 모두 참일 때 결론도 필연적으로 참이 되는 연역 논증은 수학적 증명에 널리 쓰인다.",
    "synonyms": "도출, 추론",
    "antonyms": "귀납, 직관",
    "isCsatPool": true
  },
  {
    "id": "CSAT_007",
    "category": "인문·철학",
    "word": "전제",
    "meaning": "어떠한 추론이나 결론을 내리기에 앞서 미리 기본으로 세워 두는 조건이나 명제.",
    "sourceSentence": "상대방의 주장을 정확히 비판하려면 그 주장의 밑바탕에 깔린 숨은 전제부터 살펴야 한다.",
    "synonyms": "기초, 가정, 토대",
    "antonyms": "결론, 귀결",
    "isCsatPool": true
  },
  {
    "id": "CSAT_008",
    "category": "인문·철학",
    "word": "함의",
    "meaning": "말이나 글, 개념의 표면 너머에 깊은 뜻이 속에 담겨 있음.",
    "sourceSentence": "그 판결문이 지닌 철학적 함의를 파악하기 위해 연구자들은 당시의 시대적 맥락을 검토했다.",
    "synonyms": "내포, 암시",
    "antonyms": "직설, 노출",
    "isCsatPool": true
  },
  {
    "id": "CSAT_009",
    "category": "인문·철학",
    "word": "성찰",
    "meaning": "자기가 한 일이나 내면의 모습을 깊이 되돌아보고 반성하여 살핌.",
    "sourceSentence": "소크라테스는 끊임없는 자기 성찰이 없는 삶은 인간답게 살 가치가 없다고 강조했다.",
    "synonyms": "반성, 자성, 내성",
    "antonyms": "자만, 망각",
    "isCsatPool": true
  },
  {
    "id": "CSAT_010",
    "category": "인문·철학",
    "word": "천착",
    "meaning": "어떤 대상이나 학문적 문제의 근본 원리를 파고들어 깊이 연구함.",
    "sourceSentence": "그 학자는 평생 조선 후기 실학사상의 형성 과정 하나에만 끈질기게 천착하여 연구서를 펴냈다.",
    "synonyms": "탐구, 구명, 심구",
    "antonyms": "수박겉핥기, 방관",
    "isCsatPool": true
  },
  {
    "id": "CSAT_011",
    "category": "인문·철학",
    "word": "실존",
    "meaning": "고정된 추상적 본질에 앞서 지금 여기에 주체적으로 살아 숨 쉬며 존재함.",
    "sourceSentence": "사르트르는 인간이 스스로의 선택을 통해 자기 삶을 만들어 가는 실존 주체라고 역설했다.",
    "synonyms": "현존, 실재",
    "antonyms": "허구, 공상",
    "isCsatPool": true
  },
  {
    "id": "CSAT_012",
    "category": "인문·철학",
    "word": "형이상학",
    "meaning": "감각으로 경험할 수 있는 현상계를 넘어 존재의 궁극적 근본 원리를 탐구하는 학문.",
    "sourceSentence": "논리실증주의자들은 경험적 관찰로 검증할 수 없는 전통 형이상학 명제들을 비판하였다.",
    "synonyms": "본체론, 순수철학",
    "antonyms": "경험론, 실증주의",
    "isCsatPool": true
  },
  {
    "id": "CSAT_013",
    "category": "인문·철학",
    "word": "정합성",
    "meaning": "여러 명제나 믿음들이 하나의 체계 안에서 서로 모순 없이 일관되게 들어맞는 성질.",
    "sourceSentence": "새로운 지식이 참으로 인정받으려면 기존에 확립된 믿음 체계와 논리적 정합성을 이루어야 한다.",
    "synonyms": "일관성, 합치성",
    "antonyms": "모순성, 비일관성",
    "isCsatPool": true
  },
  {
    "id": "CSAT_014",
    "category": "인문·철학",
    "word": "변증법",
    "meaning": "대립하는 두 입장의 모순을 극복하고 통합하여 더 높은 차원의 진리로 나아가는 논리.",
    "sourceSentence": "헤겔은 역사가 정립과 반정립의 갈등을 거쳐 종합으로 나아가는 변증법 운동이라고 설명했다.",
    "synonyms": "지양논리, 통합논리",
    "antonyms": "독단론, 이분법",
    "isCsatPool": true
  },
  {
    "id": "CSAT_015",
    "category": "인문·철학",
    "word": "내재",
    "meaning": "어떤 사물이나 현상의 범위 안쪽에 본래부터 속하여 깃들어 있음.",
    "sourceSentence": "스피노자는 신이 세계 바깥에 따로 존재하는 것이 아니라 자연 만물 속에 내재한다고 보았다.",
    "synonyms": "내포, 잠재",
    "antonyms": "초월, 외재",
    "isCsatPool": true
  },
  {
    "id": "CSAT_016",
    "category": "인문·철학",
    "word": "초월",
    "meaning": "일상적인 경험이나 인간 인식의 한계 범위를 뛰어넘어 그 너머에 자리함.",
    "sourceSentence": "칸트는 인간의 이성이 감각 경험의 한계를 초월한 물자체의 세계를 직접 알 수는 없다고 보았다.",
    "synonyms": "극복, 탈피",
    "antonyms": "내재, 국한",
    "isCsatPool": true
  },
  {
    "id": "CSAT_017",
    "category": "인문·철학",
    "word": "회의",
    "meaning": "당연하게 받아들여지던 지식의 확실성에 의심을 품고 근본부터 다시 따져 물음.",
    "sourceSentence": "데카르트는 결코 의심할 수 없는 확실한 진리를 찾기 위해 방법적 회의를 수행하였다.",
    "synonyms": "의심, 의구",
    "antonyms": "맹신, 확신",
    "isCsatPool": true
  },
  {
    "id": "CSAT_018",
    "category": "인문·철학",
    "word": "선험적",
    "meaning": "감각적 경험에 앞서 인간이 대상을 인식할 수 있도록 미리 갖추어진 형식에 관한 것.",
    "sourceSentence": "시간과 공간은 외부 사물에서 얻은 개념이 아니라 인간에게 주어진 선험적 직관 형식이다.",
    "synonyms": "선천적, 본유적",
    "antonyms": "경험적, 후천적",
    "isCsatPool": true
  },
  {
    "id": "CSAT_019",
    "category": "인문·철학",
    "word": "타율",
    "meaning": "스스로 세운 원칙이 아니라 외부의 강제나 남의 명령에 이끌리어 움직임.",
    "sourceSentence": "보상이나 처벌이 두려워 규칙을 지키는 행위는 도덕적 주체성이 결여된 타율 행위에 해당한다.",
    "synonyms": "강제, 피동, 종속",
    "antonyms": "자율, 자발",
    "isCsatPool": true
  },
  {
    "id": "CSAT_020",
    "category": "인문·철학",
    "word": "주체",
    "meaning": "외부 대상에 능동적으로 작용을 가하거나 인식과 실천을 스스로 이끌어 가는 당사자.",
    "sourceSentence": "근대 철학은 인간을 자연의 법칙을 스스로 탐구하고 해석하는 인식의 주체로 자리매김했다.",
    "synonyms": "주인공, 당사자",
    "antonyms": "객체, 타자",
    "isCsatPool": true
  },
  {
    "id": "CSAT_021",
    "category": "인문·철학",
    "word": "객관",
    "meaning": "개인의 사사로운 감정이나 편견에서 벗어나 누가 보아도 참으로 인정되는 보편적 입장.",
    "sourceSentence": "역사가는 사료를 해석할 때 자신의 선호를 배제하고 엄밀한 객관 태도를 유지해야 한다.",
    "synonyms": "중립, 공정",
    "antonyms": "주관, 편견",
    "isCsatPool": true
  },
  {
    "id": "CSAT_022",
    "category": "인문·철학",
    "word": "역지사지",
    "meaning": "처지를 서로 바꾸어 자기가 아닌 상대편의 입장에서 헤아려 생각함.",
    "sourceSentence": "갈등을 평화롭게 해결하기 위해서는 타인의 아픔을 내 것처럼 헤아리는 역지사지 자세가 필요하다.",
    "synonyms": "공감, 상호이해",
    "antonyms": "아전인수, 독선",
    "isCsatPool": true
  },
  {
    "id": "CSAT_023",
    "category": "인문·철학",
    "word": "관념",
    "meaning": "현실의 구체적 사물에 대하여 인간이 머릿속에 품고 있는 추상적인 생각이나 상.",
    "sourceSentence": "경험론자들은 인간의 마음에 태어날 때부터 새겨진 본유 관념은 존재하지 않는다고 주장했다.",
    "synonyms": "개념, 의식",
    "antonyms": "실물, 물질",
    "isCsatPool": true
  },
  {
    "id": "CSAT_024",
    "category": "인문·철학",
    "word": "환기",
    "meaning": "잊히거나 무뎌져 있던 관심, 주의, 기억 따위를 다시 일깨워 불러일으킴.",
    "sourceSentence": "작품 속 반복되는 종소리는 독자에게 삶의 유한성에 대한 문제의식을 선명하게 환기한다.",
    "synonyms": "일깨움, 각성",
    "antonyms": "망각, 외면",
    "isCsatPool": true
  },
  {
    "id": "CSAT_025",
    "category": "인문·철학",
    "word": "수양",
    "meaning": "몸과 마음을 꾸준히 갈고닦아 도덕적 품성과 지혜를 높은 경지로 기름.",
    "sourceSentence": "성리학에서는 사물의 이치를 탐구하는 공부와 내면을 바르게 다스리는 수양을 하나로 보았다.",
    "synonyms": "도야, 수련",
    "antonyms": "방종, 타락",
    "isCsatPool": true
  },
  {
    "id": "CSAT_026",
    "category": "사회·경제·법",
    "word": "괴리",
    "meaning": "이론과 현실, 또는 제도와 실제 삶이 서로 어그러져 동떨어짐.",
    "sourceSentence": "법 조항이 사회 변화를 제때 반영하지 못하면 법 규범과 국민 감정 사이의 괴리가 커진다.",
    "synonyms": "이질, 단절, 불일치",
    "antonyms": "일치, 부합",
    "isCsatPool": true
  },
  {
    "id": "CSAT_027",
    "category": "사회·경제·법",
    "word": "수렴",
    "meaning": "여럿으로 흩어진 의견이나 경제 지표가 하나의 중심이나 값으로 모여 정리됨.",
    "sourceSentence": "위원회는 공청회를 열어 이해 당사자들의 다양한 의견을 폭넓게 수렴한 뒤 최종안을 확정했다.",
    "synonyms": "집약, 통합",
    "antonyms": "발산, 분열",
    "isCsatPool": true
  },
  {
    "id": "CSAT_028",
    "category": "사회·경제·법",
    "word": "귀결",
    "meaning": "여러 논의나 과정이 마침내 어떤 결말이나 결과에 이르게 됨.",
    "sourceSentence": "공정 거래 질서를 훼손하는 담합 행위는 결국 소비자 후생의 감소라는 결과로 귀결된다.",
    "synonyms": "결론, 종결, 귀착",
    "antonyms": "발단, 시초",
    "isCsatPool": true
  },
  {
    "id": "CSAT_029",
    "category": "사회·경제·법",
    "word": "상쇄",
    "meaning": "상반되는 두 힘이나 영향이 서로 맞비기어 효과가 줄어들거나 사라짐.",
    "sourceSentence": "수출 물량 증가로 얻은 이익이 원자재 수입 가격 급등에 따른 손실로 인해 대부분 상쇄되었다.",
    "synonyms": "감쇄, 중화",
    "antonyms": "가중, 배가",
    "isCsatPool": true
  },
  {
    "id": "CSAT_030",
    "category": "사회·경제·법",
    "word": "경직성",
    "meaning": "시장 상황이나 환경이 변해도 가격이나 제도가 유연하게 바뀌지 않고 굳어 있는 성질.",
    "sourceSentence": "임금이나 물가가 단기간에 쉽게 내려가지 않는 하방 경직성은 경기 침체기 실업의 원인이 된다.",
    "synonyms": "고착성, 비유연성",
    "antonyms": "유연성, 신축성",
    "isCsatPool": true
  },
  {
    "id": "CSAT_031",
    "category": "사회·경제·법",
    "word": "유인",
    "meaning": "경제 주체들의 선택이나 행동을 특정한 방향으로 이끌어 내는 보상이나 자극.",
    "sourceSentence": "특허 제도는 발명가에게 일정 기간 독점권을 보장함으로써 기술 혁신에 나설 유인을 제공한다.",
    "synonyms": "동기, 자극, 촉진책",
    "antonyms": "억제책, 장벽",
    "isCsatPool": true
  },
  {
    "id": "CSAT_032",
    "category": "사회·경제·법",
    "word": "외부성",
    "meaning": "어떤 경제 활동이 시장 거래와 무관한 제삼자에게 의도치 않은 이익이나 손해를 미치는 현상.",
    "sourceSentence": "환경 오염처럼 부정적 외부성이 발생하는 시장에서는 정부의 조세나 규제 개입이 요청된다.",
    "synonyms": "파생효과, 외부효과",
    "antonyms": "내부화, 독립성",
    "isCsatPool": true
  },
  {
    "id": "CSAT_033",
    "category": "사회·경제·법",
    "word": "형평성",
    "meaning": "어느 한쪽으로 치우치지 않고 각자의 여건을 고려하여 고르고 공정하게 대우하는 성질.",
    "sourceSentence": "조세 정책을 설계할 때는 경제적 효율성뿐만 아니라 소득 계층 간 세부담의 형평성도 고려해야 한다.",
    "synonyms": "공정성, 균형성",
    "antonyms": "편파성, 불공정",
    "isCsatPool": true
  },
  {
    "id": "CSAT_034",
    "category": "사회·경제·법",
    "word": "재량",
    "meaning": "법령이 허용한 범위 안에서 행정 기관이나 담당자가 스스로 판단하여 처리하는 권한.",
    "sourceSentence": "행정청이 공익과 사익을 비교하지 않고 한계를 넘어 권한을 행사하면 재량 남용으로 위법이 된다.",
    "synonyms": "자율권, 판단권",
    "antonyms": "기속, 강제규정",
    "isCsatPool": true
  },
  {
    "id": "CSAT_035",
    "category": "사회·경제·법",
    "word": "소급",
    "meaning": "새로 제정된 법률이나 규정의 효력을 그것이 만들어지기 이전의 과거 사실에까지 거슬러 적용함.",
    "sourceSentence": "법적 안정성을 지키기 위해 행위 당시 적법했던 일을 사후에 만든 법률로 소급하여 처벌하는 입법은 금지된다.",
    "synonyms": "역적용, 거스름",
    "antonyms": "장래효, 순차적용",
    "isCsatPool": true
  },
  {
    "id": "CSAT_036",
    "category": "사회·경제·법",
    "word": "귀속",
    "meaning": "재산이나 권리, 법적 책임 따위가 특정한 주체에게 돌아가 속하게 됨.",
    "sourceSentence": "대리인이 권한 범위 내에서 체결한 계약의 법률효과는 대리인이 아니라 본인에게 직접 귀속된다.",
    "synonyms": "소속, 귀착",
    "antonyms": "분리, 면제",
    "isCsatPool": true
  },
  {
    "id": "CSAT_037",
    "category": "사회·경제·법",
    "word": "파급",
    "meaning": "한 분야에서 일어난 변화나 영향이 점차 주변의 다른 영역으로 널리 번지어 미침.",
    "sourceSentence": "기준 금리 인상은 가계 대출 이자 부담을 넘어 소비 위축과 투자 감소로 빠르게 파급되었다.",
    "synonyms": "확산, 전파",
    "antonyms": "국한, 축소",
    "isCsatPool": true
  },
  {
    "id": "CSAT_038",
    "category": "사회·경제·법",
    "word": "담론",
    "meaning": "사회 구성원들이 특정 의제를 둘러싸고 공론장에서 형성하고 주고받는 체계적인 논의.",
    "sourceSentence": "인공지능 윤리에 관한 사회적 담론이 활발해지면서 기술 규제 법안 마련에도 속도가 붙었다.",
    "synonyms": "논의, 공론",
    "antonyms": "침묵, 독백",
    "isCsatPool": true
  },
  {
    "id": "CSAT_039",
    "category": "사회·경제·법",
    "word": "규범",
    "meaning": "인간이 공동체 생활을 유지하기 위해 마땅히 따르고 지켜야 할 행동의 본보기나 규칙.",
    "sourceSentence": "법은 도덕과 달리 위반했을 때 국가 권력에 의한 강제 제재가 뒤따르는 사회 규범이다.",
    "synonyms": "준칙, 법칙, 기준",
    "antonyms": "일탈, 무질서",
    "isCsatPool": true
  },
  {
    "id": "CSAT_040",
    "category": "사회·경제·법",
    "word": "위계",
    "meaning": "법령이나 조직, 개념 체계 안에서 효력이나 지위의 높낮이에 따라 매겨진 등급 질서.",
    "sourceSentence": "하위 법령은 상위 법률에 어긋날 수 없다는 법령의 위계 질서는 법치주의의 근간을 이룬다.",
    "synonyms": "서열, 계층",
    "antonyms": "수평, 평등",
    "isCsatPool": true
  },
  {
    "id": "CSAT_041",
    "category": "사회·경제·법",
    "word": "구속력",
    "meaning": "법률이나 조약, 계약 따위가 당사자의 자유로운 행동을 법적으로 묶어 따르게 하는 힘.",
    "sourceSentence": "양측이 서명한 합의서는 단순한 선언에 그치지 않고 위반 시 손해배상 책임을 지우는 법적 구속력을 갖는다.",
    "synonyms": "강제력, 기속력",
    "antonyms": "임의성, 자율성",
    "isCsatPool": true
  },
  {
    "id": "CSAT_042",
    "category": "사회·경제·법",
    "word": "희소성",
    "meaning": "인간의 욕구는 무한한 데 비해 이를 충족해 줄 자원의 양이 상대적으로 제한되어 부족한 상태.",
    "sourceSentence": "자원의 희소성 때문에 모든 경제 주체는 무엇을 얼마나 생산하고 소비할지 선택의 문제에 직면한다.",
    "synonyms": "부족성, 제한성",
    "antonyms": "풍부성, 무한성",
    "isCsatPool": true
  },
  {
    "id": "CSAT_043",
    "category": "사회·경제·법",
    "word": "탄력성",
    "meaning": "가격이나 소득 같은 원인이 변할 때 수요량이나 공급량이 얼마나 민감하게 변하는지 나타내는 정도.",
    "sourceSentence": "대체재가 많은 상품일수록 가격이 조금만 올라도 소비자가 다른 상품으로 옮겨 가므로 수요의 가격 탄력성이 크다.",
    "synonyms": "민감도, 반응도",
    "antonyms": "경직성, 둔감성",
    "isCsatPool": true
  },
  {
    "id": "CSAT_044",
    "category": "사회·경제·법",
    "word": "강제",
    "meaning": "권력이나 제도적 힘으로 상대방의 자유 의사를 억누르고 원하지 않는 일을 억지로 시킴.",
    "sourceSentence": "조세는 국가가 공공서비스 재원을 마련하기 위해 개별적 반대급부 없이 국민에게 강제로 징수하는 부담금이다.",
    "synonyms": "강요, 압박",
    "antonyms": "자발, 동의",
    "isCsatPool": true
  },
  {
    "id": "CSAT_045",
    "category": "사회·경제·법",
    "word": "합의",
    "meaning": "서로 다른 이해나 주장을 조율하여 당사자들이 일치된 하나의 의사에 도달함.",
    "sourceSentence": "민법상 계약은 청약과 승낙이라는 두 의사 표시가 서로 일치하는 합의가 이루어질 때 성립한다.",
    "synonyms": "동의, 타결, 일치",
    "antonyms": "결렬, 대립",
    "isCsatPool": true
  },
  {
    "id": "CSAT_046",
    "category": "사회·경제·법",
    "word": "위임",
    "meaning": "일정한 사무를 처리할 권한이나 법적 책임을 다른 사람이나 하위 기관에 맡김.",
    "sourceSentence": "국회는 전문적이고 세부적인 기술 기준을 대통령령으로 정할 수 있도록 법률을 통해 행정부에 위임하였다.",
    "synonyms": "위탁, 수권",
    "antonyms": "회수, 직접행사",
    "isCsatPool": true
  },
  {
    "id": "CSAT_047",
    "category": "사회·경제·법",
    "word": "이해관계",
    "meaning": "집단이나 개인 사이에 서로 이익이 되거나 손해가 걸려 있는 실질적인 연관.",
    "sourceSentence": "공직자가 직무 수행 과정에서 사적인 이해관계와 충돌할 우려가 있을 때는 스스로 심사를 회피해야 한다.",
    "synonyms": "득실관계, 손익관계",
    "antonyms": "무관함, 초연함",
    "isCsatPool": true
  },
  {
    "id": "CSAT_048",
    "category": "사회·경제·법",
    "word": "공익",
    "meaning": "특정 개인이나 집단의 사사로운 이익이 아니라 사회 구성원 전체에 두루 돌아가는 공공의 이익.",
    "sourceSentence": "헌법상 국민의 기본권이라도 사회 질서와 공익을 보호하기 위해 필요한 경우에 한하여 법률로써 제한될 수 있다.",
    "synonyms": "공공이익, 공동선",
    "antonyms": "사익, 사리사욕",
    "isCsatPool": true
  },
  {
    "id": "CSAT_049",
    "category": "사회·경제·법",
    "word": "자율",
    "meaning": "외부의 간섭이나 강요에 의하지 않고 스스로 세운 원칙에 따라 자신의 행동을 통제함.",
    "sourceSentence": "사적 자치의 원칙은 개인이 자신의 법률관계를 국가의 간섭 없이 자유로운 자율 의사에 따라 형성함을 뜻한다.",
    "synonyms": "자치, 자발",
    "antonyms": "타율, 통제",
    "isCsatPool": true
  },
  {
    "id": "CSAT_050",
    "category": "사회·경제·법",
    "word": "양극화",
    "meaning": "중간 부분이 약화되고 양쪽 끝단으로 자원이나 의견의 격차가 점점 심하게 벌어지는 현상.",
    "sourceSentence": "디지털 기술 격차가 심화되면서 고숙련 일자리와 저숙련 일자리로 나뉘는 노동 시장의 양극화가 가속되고 있다.",
    "synonyms": "이분화, 격차심화",
    "antonyms": "균등화, 평준화",
    "isCsatPool": true
  },
  {
    "id": "CSAT_051",
    "category": "과학·기술",
    "word": "매개",
    "meaning": "서로 떨어져 있는 두 물질이나 현상 사이에서 작용이나 전달을 다리 놓아 이어 줌.",
    "sourceSentence": "신경 세포 사이의 좁은 틈인 시냅스에서는 화학 물질이 전기 신호 전달을 매개하는 역할을 맡는다.",
    "synonyms": "중개, 연결",
    "antonyms": "차단, 단절",
    "isCsatPool": true
  },
  {
    "id": "CSAT_052",
    "category": "과학·기술",
    "word": "환원",
    "meaning": "복잡한 상위 현상을 더 근본적이고 단순한 하위 구성 요소들의 법칙으로 되돌려 설명함.",
    "sourceSentence": "생명 현상 전체를 분자와 원자의 물리화학적 반응만으로 완전히 환원하여 설명할 수 있는지에 대한 논쟁이 이어진다.",
    "synonyms": "귀착, 분해설명",
    "antonyms": "창발, 전일주의",
    "isCsatPool": true
  },
  {
    "id": "CSAT_053",
    "category": "과학·기술",
    "word": "가역적",
    "meaning": "외부 조건을 바꾸어 주면 한 번 일어난 상태 변화가 본래의 상태로 다시 되돌아갈 수 있는 것.",
    "sourceSentence": "물이 얼음이 되거나 수증기로 증발하는 상변화는 온도와 압력 조건에 따라 원래대로 돌아가는 가역적 변화이다.",
    "synonyms": "회복성, 복원성",
    "antonyms": "비가역적, 영구적",
    "isCsatPool": true
  },
  {
    "id": "CSAT_054",
    "category": "과학·기술",
    "word": "항상성",
    "meaning": "외부 환경이 급격히 변하더라도 체온이나 혈당 같은 생체 내부 상태를 일정하게 유지하려는 성질.",
    "sourceSentence": "인체는 더운 여름에 땀을 흘려 열을 방출함으로써 체온을 일정하게 지키는 정교한 항상성 조절 체계를 갖추고 있다.",
    "synonyms": "균형유지, 평형성",
    "antonyms": "불안정성, 교란",
    "isCsatPool": true
  },
  {
    "id": "CSAT_055",
    "category": "과학·기술",
    "word": "임계",
    "meaning": "물질의 상이나 물리적 성질이 다른 상태로 급격히 전환되는 경계가 되는 기준 지점.",
    "sourceSentence": "도체 내부의 온도를 기준 이하로 낮추어 특정 임계 지점을 통과하면 전기 저항이 완전히 사라지는 초전도 현상이 나타난다.",
    "synonyms": "한계점, 전환점",
    "antonyms": "평상시, 안정구간",
    "isCsatPool": true
  },
  {
    "id": "CSAT_056",
    "category": "과학·기술",
    "word": "촉매",
    "meaning": "화학 반응에 참여하여 활성화 에너지를 낮추어 반응 속도를 변화시키되 자신은 소모되지 않는 물질.",
    "sourceSentence": "생체 내 효소는 체온 정도의 낮은 온도에서도 복잡한 대사 반응이 빠르게 일어나도록 돕는 생물학적 촉매이다.",
    "synonyms": "촉진제, 반응매개체",
    "antonyms": "억제제, 저해제",
    "isCsatPool": true
  },
  {
    "id": "CSAT_057",
    "category": "과학·기술",
    "word": "기제",
    "meaning": "생리 현상이나 기계 장치, 심리 작용 따위가 실제로 작동하여 결과를 만들어 내는 구체적인 원리.",
    "sourceSentence": "백신이 면역 기억 세포를 형성하여 병원체를 방어하는 분자 수준의 작동 기제가 최근 실험으로 규명되었다.",
    "synonyms": "작동원리, 메커니즘",
    "antonyms": "우연, 무질서",
    "isCsatPool": true
  },
  {
    "id": "CSAT_058",
    "category": "과학·기술",
    "word": "수반",
    "meaning": "어떤 주된 현상이나 작용이 일어날 때 다른 부수적인 현상이나 결과가 함께 따라 일어남.",
    "sourceSentence": "화석 연료의 연소 과정은 필연적으로 열에너지 방출과 함께 이산화탄소 배출을 수반한다.",
    "synonyms": "동반, 병행",
    "antonyms": "분리, 배제",
    "isCsatPool": true
  },
  {
    "id": "CSAT_059",
    "category": "과학·기술",
    "word": "인과",
    "meaning": "앞선 원인에 의해 필연적으로 뒤따라 나타나는 결과 사이의 연관 관계.",
    "sourceSentence": "두 변수가 함께 움직인다고 해서 곧바로 한쪽이 다른 쪽을 일으켰다는 인과 관계가 성립하는 것은 아니다.",
    "synonyms": "원인결과, 필연관계",
    "antonyms": "우연, 독립",
    "isCsatPool": true
  },
  {
    "id": "CSAT_060",
    "category": "과학·기술",
    "word": "표상",
    "meaning": "외부 세계의 정보나 대상을 뇌의 인지 체계나 컴퓨터의 기호 구조로 내부에 다시 나타내 보임.",
    "sourceSentence": "인공신경망은 입력된 이미지의 윤곽선과 질감 특징을 다층 벡터 공간 위의 수치 데이터로 변환하여 표상한다.",
    "synonyms": "상징화, 내적표현",
    "antonyms": "실물자체, 무형식",
    "isCsatPool": true
  },
  {
    "id": "CSAT_061",
    "category": "과학·기술",
    "word": "등가",
    "meaning": "겉으로 드러난 형태는 다르더라도 물리적 작용이나 에너지, 논리적 가치가 서로 동등함.",
    "sourceSentence": "아인슈타인은 중력장 안에 정지해 있는 상태와 일정한 가속도로 운동하는 상태가 물리적으로 등가임을 밝혔다.",
    "synonyms": "동치, 동등가치",
    "antonyms": "부등, 차등",
    "isCsatPool": true
  },
  {
    "id": "CSAT_062",
    "category": "과학·기술",
    "word": "간섭",
    "meaning": "둘 이상의 파동이 같은 공간에서 겹쳐질 때 위상차에 따라 진폭이 더 커지거나 서로 상쇄되는 현상.",
    "sourceSentence": "노이즈 캔슬링 이어폰은 외부 소음과 반대 위상의 음파를 발생시켜 소리를 지우는 상쇄 간섭 원리를 이용한다.",
    "synonyms": "파동중첩, 상호작용",
    "antonyms": "독립전파, 분리진행",
    "isCsatPool": true
  },
  {
    "id": "CSAT_063",
    "category": "과학·기술",
    "word": "발현",
    "meaning": "생물체의 유전자 속에 저장되어 있던 유전 정보가 단백질 합성을 거쳐 실제 형질로 겉에 드러남.",
    "sourceSentence": "모든 체세포는 동일한 디엔에이를 지니고 있지만 세포마다 선택적으로 발현되는 유전자 종류가 달라 기능이 분화된다.",
    "synonyms": "현현, 발로, 표출",
    "antonyms": "잠복, 억제",
    "isCsatPool": true
  },
  {
    "id": "CSAT_064",
    "category": "과학·기술",
    "word": "저해",
    "meaning": "효소 반응이나 생물학적 성장, 기술적 공정 따위가 정상적으로 진행되지 못하도록 막아 방해함.",
    "sourceSentence": "특정 항생제는 세균의 세포벽 합성 효소에 결합하여 세균의 증식을 선택적으로 저해하는 방식으로 작용한다.",
    "synonyms": "억제, 방해, 차단",
    "antonyms": "촉진, 활성화",
    "isCsatPool": true
  },
  {
    "id": "CSAT_065",
    "category": "과학·기술",
    "word": "추이",
    "meaning": "자연 현상이나 관측 수치가 시간의 흐름에 따라 점차 변하여 옮아가는 과정이나 경향.",
    "sourceSentence": "기상 연구진은 지난 백 년간 해수면 온도 상승 추이를 분석하여 태풍 강도 변화와의 연관성을 예측했다.",
    "synonyms": "변화경향, 추세",
    "antonyms": "정체, 고정",
    "isCsatPool": true
  },
  {
    "id": "CSAT_066",
    "category": "과학·기술",
    "word": "편차",
    "meaning": "개별 관측값이나 측정치가 기준이 되는 전체 평균값에서 벗어나 차이 나는 정도.",
    "sourceSentence": "반복 측정한 실험값들의 표준 편차가 작을수록 측정 장비의 정밀도가 높고 데이터가 평균 주변에 밀집해 있다.",
    "synonyms": "차이, 오차폭",
    "antonyms": "일치, 균일",
    "isCsatPool": true
  },
  {
    "id": "CSAT_067",
    "category": "과학·기술",
    "word": "가설",
    "meaning": "관찰된 자연 현상의 원인을 설명하기 위해 실험적 검증에 앞서 잠정적으로 세워 둔 과학적 진술.",
    "sourceSentence": "과학자는 낯선 현상을 마주하면 먼저 잠정적인 가설을 세우고 이를 시험할 수 있는 통제 실험을 설계한다.",
    "synonyms": "잠정이론, 추정명제",
    "antonyms": "정설, 확정법칙",
    "isCsatPool": true
  },
  {
    "id": "CSAT_068",
    "category": "과학·기술",
    "word": "검증",
    "meaning": "실제 실험 결과나 관측 자료를 대조하여 잠정적 주장이 참인지 거짓인지 엄밀하게 확인함.",
    "sourceSentence": "아무리 정교한 수학적 모형이라도 실제 관측 데이터와 부합하는지 확인하는 실증적 검증을 통과해야 인정받는다.",
    "synonyms": "입증, 실증, 확인",
    "antonyms": "맹신, 억측",
    "isCsatPool": true
  },
  {
    "id": "CSAT_069",
    "category": "과학·기술",
    "word": "응집",
    "meaning": "액체나 기체 속의 미세한 입자들이 서로 끌어당기는 힘에 의해 한곳으로 단단하게 뭉치어 모임.",
    "sourceSentence": "정수장에서는 물속에 떠다니는 미세한 부유 물질에 약품을 넣어 큰 덩어리로 응집시킨 뒤 바닥에 가라앉힌다.",
    "synonyms": "결집, 밀집",
    "antonyms": "분산, 확산",
    "isCsatPool": true
  },
  {
    "id": "CSAT_070",
    "category": "과학·기술",
    "word": "확산",
    "meaning": "물질의 입자가 농도나 밀도가 높은 곳에서 낮은 곳으로 스스로 퍼져 나가 전체가 고르게 섞이는 현상.",
    "sourceSentence": "폐포와 모세혈관 사이의 산소와 이산화탄소 교환은 별도의 에너지 소모 없이 분압 차이에 따른 확산으로 이루어진다.",
    "synonyms": "전파, 퍼짐",
    "antonyms": "응집, 수렴",
    "isCsatPool": true
  },
  {
    "id": "CSAT_071",
    "category": "과학·기술",
    "word": "보정",
    "meaning": "센서 측정값이나 영상 데이터의 왜곡과 오차를 계산식을 통해 바로잡아 실제 값에 가깝게 고침.",
    "sourceSentence": "위성 항법 장치는 전리층을 통과하며 발생하는 전파 지연 오차를 실시간으로 보정하여 위치 정확도를 높인다.",
    "synonyms": "교정, 수정",
    "antonyms": "왜곡, 방치",
    "isCsatPool": true
  },
  {
    "id": "CSAT_072",
    "category": "과학·기술",
    "word": "균질",
    "meaning": "혼합물이나 매질의 어느 지점을 떼어 살펴보아도 구성 성분과 물리적 성질이 고르고 똑같음.",
    "sourceSentence": "빛은 밀도와 굴절률이 일정한 균질 매질을 통과할 때는 휘어지지 않고 곧게 직진하는 성질을 보인다.",
    "synonyms": "균일, 동질",
    "antonyms": "이질, 불균일",
    "isCsatPool": true
  },
  {
    "id": "CSAT_073",
    "category": "과학·기술",
    "word": "역치",
    "meaning": "감각 기관이나 신경 세포가 흥분 반응을 일으키기 위해 넘어서야 하는 최소한의 자극 세기.",
    "sourceSentence": "신경 세포에 가해진 자극의 크기가 역치에 미치지 못하면 활동 전위가 전혀 발생하지 않는다.",
    "synonyms": "문턱값, 최소한계치",
    "antonyms": "최대치, 포화점",
    "isCsatPool": true
  },
  {
    "id": "CSAT_074",
    "category": "과학·기술",
    "word": "증폭",
    "meaning": "매우 약한 전기 신호나 파동, 유전자 조각 따위의 크기를 본래보다 훨씬 크게 불리어 키움.",
    "sourceSentence": "중합효소 연쇄 반응 기술은 극미량의 유전자 특정 구간을 짧은 시간 안에 수백만 배로 증폭하여 검출을 돕는다.",
    "synonyms": "확대, 배가",
    "antonyms": "감쇠, 축소",
    "isCsatPool": true
  },
  {
    "id": "CSAT_075",
    "category": "과학·기술",
    "word": "상관관계",
    "meaning": "한쪽 변수의 값이 커지거나 작아질 때 다른 쪽 변수도 일정한 경향을 띠고 함께 변하는 통계적 연관성.",
    "sourceSentence": "일조량과 식물 생장 속도 사이에는 뚜렷한 양의 상관관계가 관찰되지만 다른 환경 요인도 함께 통제해야 한다.",
    "synonyms": "연관성, 상호관련",
    "antonyms": "무관함, 독립성",
    "isCsatPool": true
  },
  {
    "id": "CSAT_076",
    "category": "예술·독서·논리",
    "word": "조망",
    "meaning": "높은 곳에서 멀리 내다보거나 복잡한 주제의 전체 흐름을 한눈에 넓게 내려다봄.",
    "sourceSentence": "서론에서는 개별 사조의 세부 기법을 다루기에 앞서 현대 미술사 백 년의 흐름을 거시적으로 조망하였다.",
    "synonyms": "개관, 전망, 부감",
    "antonyms": "국한, 근시안",
    "isCsatPool": true
  },
  {
    "id": "CSAT_077",
    "category": "예술·독서·논리",
    "word": "고찰",
    "meaning": "사물이나 예술 현상을 여러 각도에서 깊이 생각하여 체계적으로 연구하고 살핌.",
    "sourceSentence": "이 논문은 판소리 사설에 나타난 해학의 미학적 기능을 당시 서민 문화와 연결하여 면밀하게 고찰하였다.",
    "synonyms": "탐구, 고구, 검토",
    "antonyms": "간과, 속단",
    "isCsatPool": true
  },
  {
    "id": "CSAT_078",
    "category": "예술·독서·논리",
    "word": "통찰",
    "meaning": "예리한 관찰력과 직관으로 현상의 겉모습 너머에 숨은 본질을 꿰뚫어 봄.",
    "sourceSentence": "뛰어난 비평가는 작품의 표면적 줄거리 뒤에 숨겨진 당대 사회의 구조적 모순을 날카롭게 통찰한다.",
    "synonyms": "간파, 혜안, 직관",
    "antonyms": "맹목, 오판",
    "isCsatPool": true
  },
  {
    "id": "CSAT_079",
    "category": "예술·독서·논리",
    "word": "구현",
    "meaning": "머릿속의 추상적인 미적 구상이나 이상을 구체적인 작품이나 실제 결과물로 나타내어 이룸.",
    "sourceSentence": "건축가는 자연광이 시간대별로 실내 벽면을 따라 흐르도록 한 공간 구상을 정교한 곡선 설계로 구현했다.",
    "synonyms": "실현, 구체화",
    "antonyms": "무산, 추상화",
    "isCsatPool": true
  },
  {
    "id": "CSAT_080",
    "category": "예술·독서·논리",
    "word": "역설",
    "meaning": "표면적으로는 앞뒤가 모순되어 보이지만 그 이면에 진실하고 깊은 의미를 담고 있는 수사적 표현.",
    "sourceSentence": "소리 없는 아우성이라는 시구는 서로 충돌하는 감각을 결합해 내면의 간절함을 극대화한 역설 표현이다.",
    "synonyms": "모순어법, 반어진리",
    "antonyms": "직설, 평서",
    "isCsatPool": true
  },
  {
    "id": "CSAT_081",
    "category": "예술·독서·논리",
    "word": "간과",
    "meaning": "중요한 단서나 문제점에 큰 주의를 기울이지 않고 대강 스쳐 보아 넘김.",
    "sourceSentence": "글의 결론만 급하게 읽다 보면 필자가 단서 조항으로 달아 놓은 핵심 예외 조건을 간과하기 쉽다.",
    "synonyms": "묵과, 소홀",
    "antonyms": "주목, 중시",
    "isCsatPool": true
  },
  {
    "id": "CSAT_082",
    "category": "예술·독서·논리",
    "word": "지양",
    "meaning": "더 높은 단계로 발전하기 위하여 한쪽에 치우치거나 바람직하지 않은 방식을 하지 아니함.",
    "sourceSentence": "비평가는 작품을 작가의 개인사만으로 재단하는 환원적 독해를 지양하고 텍스트 자체의 구조에 주목했다.",
    "synonyms": "탈피, 극복",
    "antonyms": "지향, 고수",
    "isCsatPool": true
  },
  {
    "id": "CSAT_083",
    "category": "예술·독서·논리",
    "word": "지향",
    "meaning": "어떠한 미적 가치나 목표를 이루기 위하여 뜻과 방향이 한곳으로 쏠리어 향함.",
    "sourceSentence": "진경산수화는 중국 화본을 그대로 모방하던 관습에서 벗어나 우리 산천의 생생한 기운을 담아내기를 지향했다.",
    "synonyms": "추구, 지망",
    "antonyms": "지양, 회피",
    "isCsatPool": true
  },
  {
    "id": "CSAT_084",
    "category": "예술·독서·논리",
    "word": "도모",
    "meaning": "어떤 목적이나 바람직한 상태를 이루기 위하여 구체적인 대책과 방법을 세워 꾀함.",
    "sourceSentence": "박물관은 관람객이 유물을 직접 입체 영상으로 회전시켜 볼 수 있는 전시를 기획하여 소통 활성화를 도모했다.",
    "synonyms": "모색, 추진, 강구",
    "antonyms": "방치, 포기",
    "isCsatPool": true
  },
  {
    "id": "CSAT_085",
    "category": "예술·독서·논리",
    "word": "제고",
    "meaning": "작품의 완성도나 독해 효율, 가치 따위를 이전보다 한층 끌어올려 높임.",
    "sourceSentence": "문단마다 핵심어에 표시하며 중심 문장을 요약하는 습관은 긴 비문학 지문의 독해 정확도 제고에 큰 도움이 된다.",
    "synonyms": "향상, 증진, 강화",
    "antonyms": "저하, 약화",
    "isCsatPool": true
  },
  {
    "id": "CSAT_086",
    "category": "예술·독서·논리",
    "word": "배양",
    "meaning": "비판적 사고력이나 예술적 감수성, 실력 따위를 꾸준히 기르고 발전시킴.",
    "sourceSentence": "서로 다른 관점의 비평문을 비교하며 읽는 훈련은 텍스트를 입체적으로 해석하는 문해력을 배양해 준다.",
    "synonyms": "양성, 육성",
    "antonyms": "소멸, 퇴화",
    "isCsatPool": true
  },
  {
    "id": "CSAT_087",
    "category": "예술·독서·논리",
    "word": "함양",
    "meaning": "내면의 교양이나 공동체 의식, 인문학적 소양을 오랜 시간에 걸쳐 차근차근 길러 키움.",
    "sourceSentence": "고전 읽기와 깊이 있는 글쓰기는 타인의 삶을 이해하고 공감하는 인문학적 감수성을 함양하는 밑거름이다.",
    "synonyms": "도야, 배양",
    "antonyms": "상실, 고갈",
    "isCsatPool": true
  },
  {
    "id": "CSAT_088",
    "category": "예술·독서·논리",
    "word": "포용",
    "meaning": "이질적인 문화나 서로 다른 관점까지 배척하지 않고 너그럽게 감싸 받아들임.",
    "sourceSentence": "열린 예술관은 낯선 전위 예술의 실험적 시도까지 새로운 미적 가능성으로 폭넓게 포용한다.",
    "synonyms": "수용, 관용, 포섭",
    "antonyms": "배척, 배제",
    "isCsatPool": true
  },
  {
    "id": "CSAT_089",
    "category": "예술·독서·논리",
    "word": "은유",
    "meaning": "연결어 없이 원관념을 보조관념에 빗대어 대상의 숨은 속성을 암시적으로 드러내는 비유 방식.",
    "sourceSentence": "내 마음은 호수요라는 시구는 화자의 고요하고 맑은 내면을 자연물에 직접 빗대어 형상화한 은유이다.",
    "synonyms": "암유, 빗댐",
    "antonyms": "직설, 축자적표현",
    "isCsatPool": true
  },
  {
    "id": "CSAT_090",
    "category": "예술·독서·논리",
    "word": "변용",
    "meaning": "전통적인 설화나 기존 예술 양식을 현대적 문제의식에 맞게 모습과 의미를 새롭게 바꾸어 활용함.",
    "sourceSentence": "현대 소설가는 고전 심청전의 효녀 모티프를 창조적으로 변용하여 현대 사회의 가족 소외 문제를 그려냈다.",
    "synonyms": "재창조, 각색",
    "antonyms": "답습, 모방",
    "isCsatPool": true
  },
  {
    "id": "CSAT_091",
    "category": "예술·독서·논리",
    "word": "재현",
    "meaning": "눈에 보이는 현실 세계의 사물이나 역사적 장면을 회화, 연극, 문학 속에 감각적으로 다시 나타냄.",
    "sourceSentence": "사진술의 발명 이후 회화는 외형을 똑같이 모사하여 재현하는 역할에서 벗어나 작가의 내면 표현으로 나아갔다.",
    "synonyms": "모사, 형상화",
    "antonyms": "추상, 왜곡",
    "isCsatPool": true
  },
  {
    "id": "CSAT_092",
    "category": "예술·독서·논리",
    "word": "전복",
    "meaning": "기존 사회나 예술계에서 당연시되던 위계와 고정관념을 뿌리째 뒤집어 새로운 시각을 열어젖힘.",
    "sourceSentence": "뒤샹은 기성품 변기를 전시장에 내놓음으로써 예술품은 작가의 손기술로 빚어야 한다는 통념을 단숨에 전복했다.",
    "synonyms": "타파, 뒤집기",
    "antonyms": "답습, 고수",
    "isCsatPool": true
  },
  {
    "id": "CSAT_093",
    "category": "예술·독서·논리",
    "word": "모색",
    "meaning": "난관을 헤쳐 나갈 해결책이나 새로운 창작의 방향을 여러 방면으로 더듬어 찾음.",
    "sourceSentence": "공연 예술계는 전통 연희의 현장성을 살리면서도 디지털 매체와 결합할 수 있는 새로운 연출 방식을 모색하고 있다.",
    "synonyms": "탐색, 강구",
    "antonyms": "안주, 포기",
    "isCsatPool": true
  },
  {
    "id": "CSAT_094",
    "category": "예술·독서·논리",
    "word": "부각",
    "meaning": "배경과의 대비나 강조 기법을 통해 특정 인물이나 핵심 주제를 두드러지게 돋보이게 함.",
    "sourceSentence": "화가 카라바조는 어두운 배경 위로 강한 빛을 비추는 명암 대비법을 사용하여 인물의 극적인 표정을 선명히 부각했다.",
    "synonyms": "강조, 현저화",
    "antonyms": "은폐, 약화",
    "isCsatPool": true
  },
  {
    "id": "CSAT_095",
    "category": "예술·독서·논리",
    "word": "방증",
    "meaning": "직접적인 증거는 아니지만 주변의 정황과 간접 사실을 들어 어떤 주장이 참임을 뒷받침하여 밝힘.",
    "sourceSentence": "지방 고분에서도 동일한 양식의 토기가 잇따라 출토된 사실은 당시 중앙과 지방의 교류가 활발했음을 보여 주는 방증이다.",
    "synonyms": "간접증거, 정황근거",
    "antonyms": "반증, 직접증거",
    "isCsatPool": true
  },
  {
    "id": "CSAT_096",
    "category": "예술·독서·논리",
    "word": "논거",
    "meaning": "필자가 내세우는 주장의 정당성과 설득력을 뒷받침하기 위해 제시하는 객관적 자료나 이유.",
    "sourceSentence": "비판적 독자는 필자가 제시한 통계 자료가 결론을 정당화하기에 충분하고 타당한 논거인지 꼼꼼히 따져 읽는다.",
    "synonyms": "근거, 논증근거",
    "antonyms": "억측, 독단",
    "isCsatPool": true
  },
  {
    "id": "CSAT_097",
    "category": "예술·독서·논리",
    "word": "유추",
    "meaning": "두 대상이 여러 속성에서 비슷하다는 점을 바탕으로 한쪽의 알려진 성질에서 다른 쪽의 성질을 미루어 짐작함.",
    "sourceSentence": "혈액 순환 체계를 도시의 상수도 배관망에 빗대어 설명하는 방식은 친숙한 대상을 활용한 유추 논증에 해당한다.",
    "synonyms": "비유추론, 유비추리",
    "antonyms": "직접관찰, 단정",
    "isCsatPool": true
  },
  {
    "id": "CSAT_098",
    "category": "예술·독서·논리",
    "word": "절충",
    "meaning": "서로 대립하는 두 이론이나 양식의 극단을 피하고 양쪽의 장점을 알맞게 뽑아 조화롭게 아우름.",
    "sourceSentence": "그 건축물은 서양 고전주의의 대칭적 비례미와 한국 전통 한옥의 처마 곡선을 조화롭게 절충한 걸작으로 평가받는다.",
    "synonyms": "조화, 타협, 융합",
    "antonyms": "양극단, 배타",
    "isCsatPool": true
  },
  {
    "id": "CSAT_099",
    "category": "예술·독서·논리",
    "word": "함축",
    "meaning": "짧은 시어나 절제된 표현 속에 여러 겹의 정서와 상징적 의미를 은근하게 머금어 품음.",
    "sourceSentence": "고전 시조는 불과 세 줄의 정형화된 형식 안에 자연과 인생에 대한 깊은 철학적 깨달음을 응축하여 함축하고 있다.",
    "synonyms": "내포, 응축",
    "antonyms": "직설, 부연",
    "isCsatPool": true
  },
  {
    "id": "CSAT_100",
    "category": "예술·독서·논리",
    "word": "향유",
    "meaning": "문화유산이나 예술 작품이 지닌 미적 가치를 자기 것으로 누리며 깊이 맛보아 즐김.",
    "sourceSentence": "공공 미술관의 무료 개방 확대는 모든 시민이 일상 속에서 수준 높은 예술 문화를 평등하게 향유할 기회를 넓혀 준다.",
    "synonyms": "향수, 누림, 감상",
    "antonyms": "소외, 박탈",
    "isCsatPool": true
  }
];

  window.MADEVOCA_CSAT_QUIZ_100 = Object.freeze(
    CSAT_QUIZ_POOL_100.map((item) => Object.freeze({ ...item }))
  );

  window.getMadeVocaCsatQuizPool = function () {
    return window.MADEVOCA_CSAT_QUIZ_100;
  };
})();
