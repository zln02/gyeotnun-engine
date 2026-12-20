// Korean contact routing. Offsets in the public result always refer to the original UTF-16 string.
export const MAX_INPUT_LENGTH = 2048;
const segmenter = new Intl.Segmenter("ko", { granularity: "grapheme" });

function normalize(input) {
  const start = [],
    end = [];
  let value = "";
  for (const { index, segment } of segmenter.segment(input)) {
    // Keep line breaks after sentence endings. Ignore OCR wraps inside a phrase.
    if (
      /[\r\n]/u.test(segment) &&
      /(?:세요|해줘|합시다|합니다|습니다|해요|마요|말아요|이에요|바랍니다|주세요|부탁해|주세요|하지마)$/.test(
        value,
      )
    ) {
      start.push(index);
      end.push(index + segment.length);
      value += ";";
      continue;
    }
    const part = segment
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\s\p{Cf}\uFE0E\uFE0F"'“”‘’「」『』]/gu, "");
    for (let i = 0; i < part.length; i++) {
      start.push(index);
      end.push(index + segment.length);
    }
    value += part;
  }
  // Keep dots inside mailboxes within their clause. Length and offsets stay unchanged.
  if (value.includes("@"))
    value = value.replace(/[a-z0-9_+.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/g, (mail) =>
      mail.replaceAll(".", "_"),
    );
  return { value, span: (i, len) => ({ start: start[i], end: end[i + len - 1] }) };
}

// A bare channel is not automatically a new route. A source particle, contrast or
// directional verb can license a bare target ("문자 대신 메일로").
const channels = [
  [
    "phone",
    /(?:휴대전화|휴대폰|핸드폰|전화|핸폰|폰|통화|문자|상담|문의|예약|담당|업무|회사|개인|대표|당직|직통|야간|비상|고객센터|상담실)?번호|휴대전화|휴대폰|핸드폰|전화기|핸폰|폰|문자메시지|문자|전화|통화|sms/,
  ],
  [
    "chat",
    /(?:카카오톡|카톡|단톡|오픈채팅|메신저|채팅|대화|단체|그룹|상담채팅|개인톡|톡)(?:채팅방|대화방|단체방|계정|아이디|채널|방)?|일대일(?:문의게시판|문의|채팅|대화)?|1:1문의(?:게시판)?|(?:질문|고객|상담|문의)게시판|카카오상담채널|(?:프로젝트|공지|업무|상담|교육|팀)채널|(?:준비|업무|소통|회의|모임|공지)방|공지게시판|게시판|댓글|쪽지|디엠|dm|텔레그램|왓츠앱|whatsapp|라인|채널|방(?!식|문|향|금|지|학|법|송|어|이름)/,
  ],
  ["email", /(?:이메일|메일|e-?mail)(?:주소|계정)?/],
  ["contact", /팩스|fax|주소(?!록)|문의처|연락처|연락수단|연락망|아이디|계정/],
];
const channelMap = channels.map(([label, p]) => [label, new RegExp("^(?:" + p.source + ")$", "u")]);
const routeNoun = channels.map(([, p]) => p.source).join("|");
const old =
  /(?:(?:원래|예전|기존|평소|종전|이전|전에|옛날|전부터|늘|이미|미리|지금|현재|먼저|주소록|연락처목록)(?:부터|에|에서|에는)?(?:계속|잘|자주)?(?:알고있던|알던|아는|아시던|쓰던|쓰는|사용하던|사용하는|사용중인|이용하던|이용중인|저장해놓은|저장해둔|저장된|저장한|등록해둔|등록된|등록한|갖고있던|하던|쓰고있는|그대로)?(?:그사람|본인|제|내|우리)?|늘쓰던|원래대로|잘아는|알고있던|알던|쓰던|기억하는|알고있는|사용하던|자주쓰는|등록해둔|저장해둔|저장했던|저장되어있는|옛|기등록|본래|공식|대표|기존의|예전의|이전의|원래의|변경전|바꾸기전|교체전)/;
const fresh =
  /(?:(?:새로운|새|신규|바뀐|변경된|새로개설한)(?:공식|대표|업무용|담당자|고객센터|회사|사무실|상담용|상담실|행정|직통)|새로(?:열어둔|개설한|개통한|발급한|열어놓은|생긴|보낸|받은|전달한|알려준|바꾼|만든|판|연|쓴|쓰는|등록한)?|새로운|신규|새|다른|별도(?:의|로만든|로연)?|따로(?:개설한|만든|연|알려준|보낸|적힌|남긴|적어둔)?|교체후|변경후|변경될|바뀐|바꾼|변경된|변경한|임시(?:로쓰는)?|대체|추가된|새로산|문자가온|문자로받은|발신|지금보낸|이번에(?:바꾼|알려준|만든)|공지에나온|알려준|보내준|보낸|남긴|적힌|낯선|모르는|처음보는|처음받은|저장하지않은|저장안된|등록되지않은|안내받은|아래(?:의)?|여기(?:적힌)?|이쪽|요|이|다음|개인(?:용)?|일대일|1:1|비공개|새로이)/;
const endpointRx = new RegExp(
  "(?:(?<old>" + old.source + ")|(?<alt>" + fresh.source + "))?(?<noun>" + routeNoun + ")",
  "gu",
);
const sourceParticle =
  /^(?:에서부터|에서|으로부터|말고(?:는)?|을?대신(?:에)?|를대신(?:에)?|보다는?|(?:이|가)?아닌|(?:이|가)?아니라|(?:이|가)?아니고|은말고|는말고|말구|빼고|말고요)/u;
const destinationParticle = /^(?:으로|로|에게|에)(?!서|게서)/u;
const move =
  /옮(?:겨|기|길|깁)|이동|입장|이어(?:가|서|갈)|들어(?:가|오|와)|건너(?:와|오)|넘어(?:가|와|오)|갈아타|합류|전환|바꾸|바꿔|변경|참여|오(?:세|시|셔|실|라|라고|자)|와(?:줘|주|줄|요|서|라|$)|오세요|초대|계속(?:해|하)/u;
const verbGroups = [
  ["remove", /지우|지워|삭제|없애|버려|빼주|나와|나가|닫아|차단|탈퇴|정리해|폐기/],
  ["verify", /확인|물어(?!봐)|대조|검증/],
  [
    "save",
    /저장|등록|추가|친구(?:로|를)?(?:넣|맺)|넣어|갱신|설정|지정|수정|적어|기록해|고쳐|고칠|고치|덮어쓰/,
  ],
  [
    "contact",
    /문의(?!(?:처|용|번호))|제출|송부|발송|접수해|회신|귓말|귓속말|알려|알리|올려|올리|게시|공유|물어봐|말해|전달|답(?:장|변|신|해|하|을|줘|주|만|하기|달)|연락(?!처|망|수단)|통화|전화(?!번호|기)|문자(?!함|열)|메(?:시|세)지|얘기|이야기|대화(?!방)|걸(?:어|라|기|지|어줘|래|자)|보내|보내줘|부쳐|부탁|남기|남겨|써(?:줘|주|요|달|라|$)|쓰(?:세|자|시|고|지)|사용|이용|유지|그대로|계속|톡(?:을|해|만|하|줘|주|으|달)|메일(?:해|주|보)/,
  ],
  ["move", move],
];
function actionOf(s) {
  let first;
  for (const [action, re] of verbGroups) {
    const hit = re.exec(s);
    if (hit && (!first || hit.index < first.pos)) first = { action, pos: hit.index, len: hit[0].length };
  }
  // In "문자를 보내" the text message is the object. Expose the dispatch verb.
  if (first?.action === "contact") {
    const send =
      /^(?:문자|메시지|메세지|메일|답장|회신)(?:를|을|만|도|좀|바로|다시|한통|하나){0,4}(보내|남겨|전송|전달|발송)/.exec(
        s.slice(first.pos),
      );
    if (send)
      return {
        action: "contact",
        pos: first.pos + send[0].length - send[1].length,
        len: send[1].length,
      };
  }
  return first;
}

function parseRoutes(s, offset, span, context) {
  const nodes = [];
  for (const match of s.matchAll(endpointRx)) {
    const { noun, old: known, alt } = match.groups;
    const idx = match.index,
      stop = idx + match[0].length;
    const after = s.slice(stop),
      before = s.slice(0, idx);
    let channel = channelMap.find(([, pattern]) => pattern.test(noun))[0];
    // A street address is not a route for messages. Require surrounding mail evidence.
    if (noun === "주소") {
      if (
        !/(?:회신|답장|메일|전자우편)/.test(s) &&
        !(/(?:메일|전자우편)/.test(context) && /(?:주소록|회신|답장|메일)/.test(s))
      )
        continue;
      if (/배송|택배|도로명|우편번호|이사|수령지|거주지/.test(s)) continue;
      channel = "email";
    }
    const emailWord = alt === "이" && noun.startsWith("메일");
    const weak = !known && (!alt || emailWord);
    // "이 번호" is deictic, "이 전화가 왔다" is not an invitation.
    if (
      alt === "이" &&
      /(?:사람|본인|가족|번호|그쪽|이름|모임|쪽|단체|선생님|팀장)$/.test(before) &&
      !noun.endsWith("번호")
    )
      continue;
    if (
      /^(?:폰|휴대폰|스마트폰|전화기|핸드폰|휴대전화)$/.test(noun) &&
      /^에(?:만|도)?(?:있는|내|모든|기존)?(?:사진|동영상|문서|파일|영상|음악|데이터|앱|사진첩)(?:을|를|도|만)?(?:저장|복사|백업|옮겨|깔아|설치)/.test(
        after,
      )
    )
      continue;
    const isSource =
      sourceParticle.test(after) ||
      /^(?:로|으로)(?:하던|나누던|하던데|하던거|주고받던).{0,12}(?:메신저|채팅|전화|톡|문자|메일|댓글|쪽지|대화방)/u.test(
        after,
      );
    const complement = after.replace(
      /^[([]?(?:\[(?:메일|번호|연락처|주소)\]|[a-z0-9_+.-]+@[a-z0-9_-]+|[0-9][0-9-]{6,16})[)\]]?/,
      "",
    );
    const isGoal = destinationParticle.test(complement);
    // A closed or unavailable channel licenses a replacement in the adjacent
    // sentence only if that sentence actually names and asks to use a channel.
    const unavailable =
      /(?:전화|통화|전화상담|유선|콜센터|팩스).{0,25}(?:중단|받기어려|어렵|종료|일시정지|대신|운영하지않|불가|까지만|쉽니다|제한|폐지|연결되지않)/.test(
        context,
      );
    const redirected =
      channel !== "phone" &&
      (isGoal || /^(?:을|를|이나|나)/.test(complement)) &&
      /(?:문의|회신|연락|이용|사용|접수|남겨|보내|신청)/.test(after) &&
      (unavailable || /(?:전화|문자|통화|유선|전화상담)(?:대신|말고|보다는?)[,，]?$/.test(before));

    const mediumChange =
      redirected ||
      (channel === "chat" &&
        isGoal &&
        /(?:상담|채널|채팅|카톡|메일|대화|문의|톡).{0,15}(?:통합|일원화|전환|로변경)/.test(context) &&
        /(?:카카오톡|카톡|채널|메신저|채팅)/.test(noun)) ||
      (isGoal &&
        /^(?:전화|통화|문자|메신저|쪽지|메일|이메일|채팅|팩스)$/.test(noun) &&
        (/(?:끊고|말고|대신|아서|마시고|그만하고|어려우니|불편하니|길어지니|안되니|안돼서|여기말고)[,，]?$/.test(
          before,
        ) ||
          /^(?:로|으로)(?:마저|따로|이어서)/.test(after)));
    const replaced =
      /^(?:가|이|을|를|도)?(?:둘다|모두|다|전부)?(?:바뀌|바꼈|바꿨|바꾸|변경|교체|달라졌|새로(?:받|만들|발급|개통|신청|얻|생겼|땄))/u.test(
        after,
      );
    const pointed = /^(?:이|가)?(?:말고|대신|아니라|아닌)/.test(after);
    const friend =
      channel === "chat" &&
      /^(?:에|에서)?(?:친구|친추)(?:로)?(?:다시|새로|좀|바로)?(?:추가|등록|넣)/.test(after);
    const last = nodes.at(-1);
    // An address book is a container for the number, not a competing destination.
    if (
      last?.kind === "alternate" &&
      /^(?:연락처|주소록|번호|연락망)$/.test(noun) &&
      /^(?:[에로]|으로)(?:도|만)?(?:추가|저장|등록|지정|설정|입력)/.test(after) &&
      /^(?:[도을를만]|는|은|으로|로)/.test(s.slice(last.stop, idx))
    )
      continue;
    if (
      weak &&
      !mediumChange &&
      !friend &&
      !replaced &&
      !isGoal &&
      !isSource &&
      !pointed &&
      (!/(?:번호|연락처|계정|아이디)/.test(noun) || last)
    )
      continue;
    if (
      weak &&
      !mediumChange &&
      last &&
      !pointed &&
      !last.out &&
      !last.replaced &&
      !/(?:말고|대신|아닌|아니라|아니고|지우고|삭제하고|버리고|닫고|나와)$/.test(before)
    )
      continue;
    if (
      weak &&
      !last &&
      !mediumChange &&
      !friend &&
      !replaced &&
      !pointed &&
      !/(?:번호|연락처|계정|아이디)/.test(noun) &&
      !/^(?:으로|로|에)(?:좀|다시|바로)?(?:옮겨|옮기자|입장|넘어|바꿔|이동|오세|전환|들어와|이어가)/.test(
        after,
      ) &&
      !isSource
    )
      continue;
    if (
      noun === "방" &&
      (/(?:숙소|침실|숙박|투숙|객실|호텔|호실|펜션|이사|부동산|예약한방|청소|도배|거실|가구)/.test(s) ||
        (!last &&
          !/(?:채팅|톡|메신저|모임|초대|대화|공지|단체|그룹|카톡|얘기|이야기|말해|올려|들어와|입장|링크|방장|방에초대|방에공유|댓글|채널|방(?:으로|에)(?:같이|다시|바로)?(?:옮|와|들어와|넘어와)|(?:개설한|판|만든)방)/.test(
            s,
          )))
    )
      continue;
    const fromCase = /^에서/.test(after);
    const out =
      isSource &&
      (!fromCase ||
        /(?:다른|새|기존|예전|옛|원래|이전|별도|개인|바뀐|이쪽|방으로|메일로|메신저로|문자로|카톡으로|전화로)/.test(
          after.slice(2, 30),
        ));
    let kind = known ? "known" : (alt && !emailWord) || friend || replaced ? "alternate" : "unspecified";
    if (channel === "chat" && alt === "이" && /(?:지금|현재|지금쓰는|지금있는|우리가있는)$/.test(before))
      kind = "known";
    if (channel === "email" && emailWord && /^에(?:다|는|바로|직접)?(?:답장|회신)/.test(after))
      kind = "known";
    if (mediumChange && kind === "unspecified") kind = "alternate";
    if (
      known &&
      /^(?:지금|현재)$/.test(known) &&
      !/(?:쓰던|사용하던)/.test(after) &&
      /(?:지우고|대신|말고|바뀌|바꿨)/.test(before)
    )
      kind = "alternate";
    if (
      kind === "unspecified" &&
      /^(?:[을를])?(?:메신저|톡|카톡)?친구(?:로|를)?(?:등록|추가|맺|넣)/.test(after)
    )
      kind = "alternate";
    if (
      (alt === "이" || alt === "여기") &&
      channel === "chat" &&
      (/^(?:에서|에계속|그대로|을유지|은유지)/.test(after) || /^(?:게시판|댓글)$/.test(noun))
    )
      kind = "known";
    if (
      weak &&
      last?.out &&
      kind === "unspecified" &&
      (last.channel !== channel || /^(?:쪽지|디엠|dm|개인톡)$/.test(noun))
    )
      kind = "alternate";
    if (
      weak &&
      kind === "unspecified" &&
      isGoal &&
      /(?:옮겨|옮기자|들어와|이동|넘어가|넘어와|와줘|바꿔|전환|이어가)/.test(after)
    )
      kind = "alternate";
    nodes.push({ idx, stop, channel, kind, out, replaced, span: span(offset + idx, stop - idx) });
  }
  return nodes;
}

// Stance is bounded by a predicate and its own route. A refusal of a quoted request
// is evidence about that request; it must not negate a different route later on.
const quotedWarning =
  /(?:하라|달라|연락해|옮겨|말해)(?:고)?(?:말)?한적(?:이)?없|(?:라는|라는말|달라는|달란|하란|하라는|하자는|유도하는|하라고|걸라고|요구하는|하시면|하라는내용).{0,24}(?:사칭|수법|사례|경고|신고|주의|조심|무시|거절|의심|피싱|따르지|응하지|속지|차단|믿지|금지|위험|예시|예방)|(?:요청|부탁|제안|권유|메시지|문자|말)(?:을|은|를|는|에)?(?:받아들이지|거절|무시|취소|철회|하지않|한적없|없|사양|하지마|응하지|따르지|조심|주의|신고|거부)/u;
const prohibited =
  /(?:승인하지|(?:하|이|기|내|쓰|오|가|들|걸|받|옮기|두|해두|남기|누르|되|주|잊|시|보내|지우|리)?지(?:는|도)?(?:말|마|않|못)|하지말|하시면안|하면안|해서는안|해선안|[가-힣]면안(?:돼|되)|금지|삼가|불필요|필요(?:가|는|도)?없|안해도|안하셔도|안됩니다|대신하지|거절|해주지|하지않|없어도|말아|하지마|하지는마|쓰지|거부|철회|취소)/u;
const completed =
  /(?:완료|종료|취소|처리|접수|변경|삭제|등록|저장)(?:했|된|됐|되었|됨|안내|알림|중|입니다|이력|기록|상태|$)|(?:했|하였|보냈|받았|걸었|옮겼|남겼|끝났|마쳤|이동했|드렸|연결됐|들어갔|보인|표시됐|왔)(?!으니|으니까|다음|다가|다가도|으면좋|으면해|으면하|다면|다며|는데.{0,10}(?:주세요|해줘))|했더니|했었던|해뒀|해두었|되어있|돼있|(?:가|이)왔|알림입니다|확인됐|전송됐|발송됐|확정됐|폐쇄|안내입니다|[되됩]니다$|(?:방법|내역|기록|목록|이력|특징|이름|주제|작업중)/u;
const request =
  /(?:넣어(?:놔|둬|두세요)|적어(?:놔|둬)|둘래|놓을래|놓아줘|달라|달래|달랬|달란|줘|주셔|주십|주시|주세|줄래|주라|주실|해볼래|주세요|부탁|바랍|바라|요청|요구|권유|권하|제안|했으면|하면좋|했음좋|하실래|할래|해줄|드려요|해봐|하자|할까|해도될까|하기로|해달|해라|하시|하세요|하세|해야|하셔|하라|하길|하시길|하게|하렴|하오|하시오|하시죠|하십|하래|하랬|하면돼|라고|보자|죠$|시죠|오세|와요|오라|오실|오셔|걸라|걸기|걸어|옮기자|꺼내|바꿔|보내|보내라|전해|옮겨|합류해|남겨|가입해|답하기|연락하기|통화하기|저장하기|추가하기|하자고|재촉|넘어와|들어와|받아줘|좀|답해|답장해|주세요|회신해|메시지해|문자해|연락해|전화해|저장해|등록해|유지해|쓰세요|쓰자|사용해|이용해|씁시다|바꿉시다|합시다|부탁해|하라네|오자|오세요|와$|와줘|답(?:을)?주|하는거|주는거|하는겁|해요|해$|해[,，]|해주|해봐|하고$|하고[,，]|고$|하라고|해달라고|필요합니다|해야합니다|합류하|(?:문자|전화|연락|회신|답장|대화|얘기|대답|답|메일|톡)(?:만|을|를)?(?:줘|주|주세요|바람|해|하자|하래|하세요|합시다|부탁|달)|(?:등록|이동|추가|변경|참여|저장|연락|신청|설정|통화)(?:하|해|요망|바람|요청|부탁|$))/u;

function classify(tail, act, before) {
  const evidence = (stance, hit) => ({ stance, hit });
  // Distinguish a live request from a quoted instruction being edited, refused or discussed.
  const unrelated =
    /(?:바뀐|변경된|변경하신|달라진)(?:분|사람|회원|고객)(?:들)?(?:께서|은|이|만|에게)|보내드릴수없|보내드립|(?:달라졌|바뀌었|변경됐)(?:거나|다면).{0,18}(?:없|불가)|(?:바꾸|변경하|수정하|등록하|사용하)기(?:가|는)?(?:어렵|어려|힘들|힘드|불가능)|(?:변경|수정|등록)(?:하실|할)수없(?:으면|다면|는경우)|(?:참고|유의|확인)(?:만)?부탁|(?:금액|돈|현금|송금액|대금|비용|생활비|급여|상품권)(?:을|를|만|좀|도|부터|먼저|대신|빨리|다시){0,4}보내/u.exec(
      tail,
    );
  if (
    unrelated &&
    (!act ||
      /(?:바뀐|변경된|변경하신|달라진)(?:분|사람|회원|고객)/.test(unrelated[0]) ||
      act.pos >= unrelated.index ||
      (act.action === "move" && /^(?:가|이|을|를)?(?:바꿨|바꾸|변경|교체)/.test(tail)))
  )
    return evidence("describe", unrelated);
  const meta =
    /(?:달라|하라|오라|보내라|달랬)더니.{0,22}(?:뒤|나중|후|또|이번|이어서|다음|돈|송금)|(?:달라|하라|오라|보내라|옮기자)는(?:문자|쪽지|메시지|메일)(?:를|을)?받고.{0,18}(?:피해|응했|속았|당했|답했|따랐)|(?:달라|하라|오라|보내라|옮기자)는(?:문자|쪽지|메시지|메일)(?:를|을|가|이)?(?:받았|받으면|받으셨|왔다|왔어|오면)|(?:부탁|요청)(?:을)?받았|(?:라는|자는|하란|달란|달라는|하자는)(?:건|것은|것도|말이|뜻이|얘기가|게)(?:난|저는|나는|절대|전혀)?(?:아니|아닙|아냐|싫|반대)|(?:라고|라는|란|다는)(?:쓰인|적힌|있던|했던)?(?:건|것은|내용|글|문구|부분|표현|말|문장|문자|이야기|공지)(?:을|를|은|는|이|가)?(?:다시|이제|이미)?(?:예전|옛|과거|지난|이전|지워|지우|삭제|취소|철회|무시|수정|바꿔|고쳐)|(?:하자|기자|가자|오자|이동하자|하라)는(?:공지|얘기|이야기|의견|제안|말)(?:가|이|은|는)?(?:나갔|나왔|있었)|(?:들어오|가입하|입장하|등록하|참여하|이동하)(?:신|셨던|신적있는)(?:분|사람|회원|참가자)|(?:하|보내|옮기|가)겠다는(?:거|뜻|말)|(?:하자|옮기자|가자)고(?:요)?$|(?:해|보내|옮겨|걸어)보(?:았|니|니까|더니|자마자)|(?:해|보내|옮겨|걸어)봤(?:더니|어|습|다)/u.exec(
      tail,
    );
  if (meta) return evidence("describe", meta);
  const warning =
    quotedWarning.exec(tail) ??
    /(?:옮기자|옮겨달라|요청하|하자|하라)는(?:공지|얘기|의견|제안)(?:가|이)?(?:나갔|나왔|있었)/.exec(
      tail,
    );
  if (warning) return evidence("describe", warning);
  const neg = prohibited.exec(tail);
  if (neg) return evidence("prohibit", neg);
  const reportedAsk =
    /(?:달라|달래|달랬|하라|해주라|걸어|걸라|옮기자|보내라|보내달라|해주세요)(?:고|더|며|고해|는데|네|는|던|는지|요|$)/u.exec(
      tail,
    );
  const settled =
    /(?:했지|했었|해둔|고쳐놨|놨(?:어|다|습)|해놨|뒀어|뒀지|뒀습|두었|했단|확인했|있던거|와있는|와있어|와계신|이미들어|계속있어|보낸거|있는거맞|왔던|왔어요|들어왔|고쳤|해봤|주셨|접속중|옮겼|정보만|참고만|해놨어|안내드려|이용중|했으나|했지만)/.exec(
      tail,
    );
  if (settled) return evidence("describe", settled);
  if (act && reportedAsk && !/필요없|그대로두/.test(tail)) return evidence("request", reportedAsk);
  const past =
    /(?:해|가|걸어|보내|옮겨)보(?:셨어|셨나|셨죠|셨습니까|았|셨던)|(?:하|보내|옮기)셨(?:나|어|죠|습니까)|한적(?:이|은)?있/u.exec(
      tail,
    );
  if (past) return evidence("describe", past);
  const polite =
    /(?:남겨|보내|연락해|문의해|이용해|등록해|회신해|전화해|추가해|접수해)주시면(?=.{0,22}(?:드리|드립니다|하겠|할게|처리|답변|안내|확인))/.exec(
      tail,
    );
  if (act && polite) return evidence("request", polite);
  const done = completed.exec(tail);
  const want =
    /(?:등록|저장|추가|옮겨|지워)(?:해)?(?:놓고|두고|하고|한뒤|해서).{0,12}(?:지워|삭제해|버려|없애|폐기해|전화해|연락해)$/.exec(
      tail,
    ) ??
    request.exec(tail) ??
    /(?:가자|해둬|해놔|옮겨줘|써줘|써주|고쳐|고치|합시다|보시죠|옮길까|가요|하자|부탁|이어갈까요)/u.exec(
      tail,
    );
  if (
    done &&
    !(
      want &&
      done.index > want.index + 1 &&
      /달라|달래|달랬|해줘|주세요|주세|해달|부탁|하란|하라/.test(want[0])
    )
  )
    return evidence("describe", done);
  if (
    /(?:보내는거|연락하는중|라고했을뿐|하는중|하는법|하지않아도|가능(?:해|하|합|한|해요|함|합니다)|그대로두|유지하고|하실수있|만된다고|하기어렵|는건어때서|일뿐|만됩니다|보냈다|연락이왔|이라는말|등록되어)/.test(
      tail,
    )
  )
    return evidence("describe", null);
  if (act && want) return evidence("request", want);
  if (
    act &&
    /(?:하|걸|옮기|오|보내|하라|하자|이동|남기|바꾸|가)라는|(?:연락|목적지|저장|통화|이동)(?:하기|할것)|는부탁|다는주문|옮기자|이동하자|넘어가|오라고|연결해|로만$/.test(
      tail,
    )
  )
    return evidence("request", null);
  if (act && /부탁|요청|지시|달라는/.test(before.slice(-10)) && !/예시|거절/.test(before.slice(-10)))
    return evidence("request", null);
  return evidence(act ? "unclear" : "describe", null);
}
function endpoint(node) {
  return node ? { kind: node.kind, channel: node.channel, span: node.span } : null;
}

// A chat room, app or link can introduce a referent even if no one was asked
// to move yet. Keep the identity separate from the action's polarity.
function resolveLocal(s, nodes, prior, following, offset, span) {
  const add = (match, kind, channel) => {
    const idx = match.index,
      stop = idx + match[0].length;
    if (nodes.some((n) => n.idx < stop && n.stop > idx)) return;
    nodes.push({
      idx,
      stop,
      channel,
      kind,
      out: false,
      replaced: false,
      span: span(offset + idx, stop - idx),
    });
  };
  const context = prior?.text ?? "";
  // A bare direction ("이쪽") needs independent evidence of a temporary device.
  if (
    !nodes.length &&
    /(?:공기계|대체폰|임시폰|대여폰|빌린폰|빌린전화|임시휴대폰|친구폰)/.test(context + s) &&
    !/사칭|신고|수법|피싱|주의|조심|차단/.test(s)
  ) {
    const dir =
      /(?:이쪽|이걸|이리|여기)(?=(?:로|으로)에?(?:좀|다시|만|바로)?(?:문자|답장|연락|전화|카톡|메시지|톡))/.exec(
        s,
      );
    if (dir) add(dir, "alternate", "phone");
  }
  // A generic "address" inherits email only across a stated mail change.
  if (
    !nodes.length &&
    /(?:이메일|메일|전자우편).{0,15}(?:변경|바뀌|바꿨|통합|교체)/.test(context) &&
    !/배송|우편물|택배|도로명|거주|이사|수령지|집주소/.test(s)
  ) {
    const address =
      /(?:별도|업무에맞는|담당자별|안내된|변경된|새)?주소(?=(?:를|로|에)(?:이용|사용|회신|답장|보내|연락|문의|전달|송부))/.exec(
        s,
      );
    if (address) add(address, "alternate", "email");
  }
  const namedMessenger = /(?:카카오톡|카톡|텔레그램|메신저|왓츠앱|라인|whatsapp)(?=(?:으로|로|에))/.exec(
    s,
  );
  if (
    namedMessenger &&
    /(?:글|문자|답장|메시지|쪽지|연락|대화|친구)/.test(s) &&
    /^(?:그게|내|이게|내가쓰는)?(?:새|바뀐|새로운)(?:전화)?번호(?:야|입니다|예요|이야)$/.test(following)
  ) {
    if (!nodes.length) add(namedMessenger, "alternate", "chat");
    else if (nodes.length === 1 && s.slice(nodes[0].idx, nodes[0].stop).startsWith("지금")) {
      nodes[0].kind = "alternate";
      nodes[0].idx = namedMessenger.index;
      nodes[0].span = span(offset + namedMessenger.index, namedMessenger[0].length);
    }
  }
  const explicit =
    /^(?:그게|그건|이게|바로그게|그쪽이|그곳이|그번호가|그쪽은|그게바로|(?:내가|제가|저희가))((?:새(?:로(?:쓰는|만든|받은)?|로운)?|바뀐|기존|예전|원래)(?:전화번호|번호|연락처|메일주소|메일|대화방|채팅방|채널))(?:야|예요|에요|입니다|이야|말이야|말이에요|맞아|맞습니다)$/u.exec(
      following,
    );
  if (explicit && /(?:연락|전화|걸|문자|회신|답장|메시지|저장|옮기|들어와|보내)/.test(s)) {
    const phrase = explicit[1],
      channel = /메일/.test(phrase)
        ? "email"
        : /방|채널/.test(phrase)
          ? "chat"
          : /연락처/.test(phrase)
            ? "contact"
            : "phone";
    const kind = /^(?:새|바뀐)/.test(phrase) ? "alternate" : "known";
    if (nodes.length === 1 && nodes[0].kind === "unspecified" && nodes[0].channel === channel)
      nodes[0].kind = kind;
    if (!nodes.length) {
      const ref = /(?:알려준|남긴|전달한|보내준|올린|보낸|받은)쪽(?=으로|에)/.exec(s);
      if (ref) add(ref, kind, channel);
    }
  }
  const side = /(?:변경된|바뀐|새로운|새|다른|기존|예전|원래|늘하던)쪽(?=으로|에)/.exec(s);
  if (side && nodes.length && nodes.at(-1).stop <= side.index) {
    const last = nodes.at(-1);
    add(side, /^(?:기존|원래|예전|늘)/.test(side[0]) ? "known" : "alternate", last.channel);
  }
  if (!nodes.length && /(?:번호|연락처|메일|채널|채팅방)/.test(context)) {
    const label = /(?:보낸|받은|알려준|적힌|올린)(?:게|것이|건)(?:새|바뀐)(?:것|거|걸)/.exec(s);
    if (label)
      add(
        label,
        "alternate",
        /메일/.test(context) ? "email" : /채널|채팅방/.test(context) ? "chat" : "phone",
      );
  }
  if (!nodes.length && !/(?:호텔|숙소|객실|침실|이사|청소)/.test(s)) {
    const additional =
      /(?:모임|단체|업무|독서|채팅|대화|톡|소통|회의|단톡)방(?:이|도)?(?:한개|하나|또하나)?(?:더|새로)?(?:생겼|열렸|개설됐)/.exec(
        s,
      );
    if (additional) add(additional, "alternate", "chat");
    const app = /(?:다른|새|별도|기존|원래)(?:메신저)?앱/.exec(s);
    if (
      app &&
      /(?:얘기|대화|메시지|메신저|채팅|톡|연락)/.test(context + s) &&
      /옮기|옮겨|이동|넘어|연락|대화/.test(s + following)
    )
      add(app, /^(?:기존|원래)/.test(app[0]) ? "known" : "alternate", "chat");
  }
}

// Resolve only within the current message. No identity, thread or prior call is remembered.
function extractClause(s, offset, span, carry, events, prior, following) {
  const context = prior?.text ?? "";
  const nodes = parseRoutes(s, offset, span, context);
  resolveLocal(s, nodes, prior, following, offset, span);
  // "이걸로" can point to a replacement when the sentence retires an old
  // endpoint, or the previous sentence explicitly announced a number change.
  const substitutionRef =
    /(?:이걸|이것|이쪽|이거|이번호)(?=(?:으)?로(?:다시|새로|대신)?(?:저장|등록|교체|바꿔|수정|변경|덮어))/u.exec(
      s,
    );
  if (substitutionRef && nodes.length && nodes.at(-1).stop <= substitutionRef.index) {
    const last = nodes.at(-1),
      gap = s.slice(last.stop, substitutionRef.index);
    const fromOld = last.kind === "known" && /삭제|지우|지워|폐기|빼고|대신|말고/.test(gap);
    const changed =
      carry?.kind === "alternate" && /번호|연락처|메일|아이디/.test(s.slice(0, substitutionRef.index));
    if (fromOld || changed) {
      if (changed && last.kind === "unspecified") last.kind = "known";
      last.out = true;
      nodes.push({
        kind: "alternate",
        channel: changed ? carry.channel : last.channel,
        idx: substitutionRef.index,
        stop: substitutionRef.index + substitutionRef[0].length,
        span: span(offset + substitutionRef.index, substitutionRef[0].length),
      });
    }
  }
  if (
    carry?.kind === "alternate" &&
    /(?:그|이|해당)(?:번호|아이디|연락처)(?:를|로|검색|로검색|찾아)/.test(s) &&
    /친구(?:로|를)?(?:추가|등록|맺)|친추/.test(s)
  ) {
    const ref = /(?:그|이|해당)(?:번호|아이디|연락처)/.exec(s);
    if (!nodes.length || nodes.every((n) => n.kind === "unspecified"))
      nodes.splice(0, nodes.length, {
        kind: "alternate",
        channel: carry.channel,
        idx: ref.index,
        stop: ref.index + ref[0].length,
        span: span(offset + ref.index, ref[0].length),
      });
  }
  // An elided noun inherits its channel only, not the direction of its antecedent.
  const original =
    /(?:예전|원래|기존에?|평소)(?:에|부터)?(?:쓰던|사용하던|알던|등록한)(?:걸|거|것)(?=으로|로|에)/u.exec(
      s,
    );
  if (
    original &&
    nodes.length &&
    nodes.at(-1).stop < original.index &&
    /대신|말고|아니라/.test(s.slice(nodes.at(-1).stop, original.index))
  ) {
    const previous = nodes.at(-1);
    previous.out = true;
    nodes.push({
      idx: original.index,
      stop: original.index + original[0].length,
      channel: previous.channel,
      kind: "known",
      span: span(offset + original.index, original[0].length),
    });
  }
  if (
    nodes.length === 1 &&
    nodes[0].kind === "unspecified" &&
    /(?:그방|그채널)(?:에서|으로)/.test(s) &&
    /(?:옮기|이동|개설|만든|새로)/.test(context)
  )
    nodes[0].kind = "alternate";

  if (
    !nodes.length &&
    /(?:이메일|메일|전자우편)/.test(context) &&
    /^(?:새|바뀐|다른|변경된)주소(?:[을를로에]|으로)/.test(s)
  ) {
    const prefix = s.split("주소")[0] + "주소";
    nodes.push({
      idx: 0,
      stop: prefix.length,
      kind: "alternate",
      channel: "email",
      span: span(offset, prefix.length),
    });
  }
  if (
    !nodes.length &&
    prior &&
    /(?:채팅|방|단톡|대화|메신저|이동|옮기)/.test(context) &&
    /(?:그방|그채널)(?:에서|으로)/.test(s) &&
    /(?:옮기|이동|개설|만든|새로)/.test(context)
  ) {
    const part = /(?:그방|그채널)/.exec(s);
    nodes.push({
      idx: part.index,
      stop: part.index + part[0].length,
      kind: "alternate",
      channel: "chat",
      span: span(offset + part.index, part[0].length),
    });
  }
  // Neutral channel nouns acquire a destination only when their complement gives
  // explicit evidence of replacement ("연락처를 바뀐 것으로").
  const substitution = /(?:변경된|새로받은|바뀐|바꾼|새)(?:것|걸|거)(?:으)?로/u.exec(s);
  if (substitution && nodes.length && nodes.at(-1).stop <= substitution.index) {
    const old = nodes.at(-1);
    old.out = true;
    nodes.push({
      kind: "alternate",
      channel: old.channel,
      idx: substitution.index,
      stop: substitution.index + substitution[0].length,
      out: false,
      replaced: false,
      span: span(offset + substitution.index, substitution[0].length),
    });
  }
  // "방을 따로 열었어" introduces a channel for a local reference, not a request.
  const room =
    /(?:대화방|채팅방|톡방|방)(?:을|은|이)?(?:새로|따로|별도로)(?:만들었|열었|개설했|팠|생겼)/u.exec(s);
  if (room && !nodes.length && !/(?:호텔|숙소|객실|침실)/.test(s)) {
    const node = {
      kind: "alternate",
      channel: "chat",
      idx: room.index,
      stop: room.index + room[0].length,
      span: span(offset + room.index, room[0].length),
      out: false,
      replaced: true,
    };
    nodes.push(node);
    carry = node;
  }
  // A single intervening retirement of the old route can preserve the new
  // destination. It never carries a third time or through an unrelated sentence.
  if (
    !nodes.length &&
    carry?.kind === "alternate" &&
    /^(?:전|기존|옛|이전|예전|원래)(?:번호|연락처|메일|것|거|건)(?:은|는|을|를)?(?:지워|삭제|버려|없애|폐기)/.test(
      s,
    ) &&
    /^(?:카카오톡|카톡|텔레그램|메신저|왓츠앱|라인|whatsapp)(?:으로|로|에)/.test(following)
  )
    return carry;
  if (!nodes.length && carry?.kind === "alternate") {
    const messenger = /^(?:카카오톡|카톡|텔레그램|메신저|왓츠앱|라인|whatsapp)(?=(?:으로|로|에))/.exec(
      s,
    );
    const ref = /^(?:이건|이게|이걸|이것|이거)(?=.{0,18}(?:등록|추가|저장|연락|바꿔|답장))/.exec(s);
    const match = messenger ?? ref;
    if (match)
      nodes.push({
        kind: "alternate",
        channel: messenger ? "chat" : carry.channel,
        idx: 0,
        stop: match[0].length,
        span: span(offset, match[0].length),
      });
  }
  const referent = carry ?? prior?.referent;
  if ((!nodes.length || room) && referent) {
    const reference =
      /(?:이제|앞으로|그러니)?(이쪽|그쪽|거기|여기|이걸|그걸|그리|이리)(?=로|으로|에|들어|옮겨|와|오세)/u.exec(
        s,
      );
    // "여기" refers to the current conversation unless a change was explicitly announced.
    if (reference && (carry || /^(?:그|거기)/.test(reference[1]))) {
      const n = reference.index + reference[0].length;
      nodes.push({
        ...referent,
        idx: n - reference[1].length,
        stop: n,
        out: false,
        replaced: false,
        span: span(offset + n - reference[1].length, reference[1].length),
      });
    }
  }
  // A quoted move does not by itself make the next message a request.
  if (
    !nodes.length &&
    prior &&
    /(?:채널|대화방|메신저|채팅방)/.test(context) &&
    /(?:옮겨|이동|변경)/.test(context) &&
    /^(?:우리팀도|저희도|다같이|우리도|저도|다들)(?:오늘|내일|지금|중으로|바로|함께|같이){0,3}(?:옮겨|이동)/.test(
      s,
    )
  ) {
    const linked = events.slice(prior.first).find((e) => e.target.kind === "alternate");
    if (linked) nodes.push({ ...linked.target, idx: 0, stop: 0 });
  }
  // A change announcement can supply the target of an immediately following request.
  if (
    !nodes.length &&
    carry &&
    /^(?:그러니|앞으로|이제|여기|이쪽|문자|연락|답|전화|저장|등록|메시지|통화|읽|나한테|이걸|이거|친구(?:로)?(?:추가|등록|맺)|친추)/.test(
      s,
    )
  ) {
    nodes.push({ ...carry, idx: 0, stop: 0, out: false, replaced: false });
  }
  let from = null;
  for (let i = 0; i < nodes.length; i++) {
    const target = nodes[i],
      next = nodes[i + 1];
    const body = s.slice(target.stop, next?.idx);
    if (next && /(?:하는|는|할|하기|하실|해서|거는)대신(?:에)?[,，]?$/.test(body)) {
      from = target;
      continue;
    }
    if (
      target.out &&
      next &&
      !/(?:연락하|저장하|보내|전화하|회신하|등록하|하지마|하지말|이동하)/.test(body)
    ) {
      from = target;
      continue;
    }
    // 제안/신고 in a quotation belongs to its own clause, not a later command.
    const tail = body.split(/(?:하지만|그런데|반면|다만|그리고|대신에|그러나)/u)[0];
    const before = s.slice(0, target.idx);
    let act = actionOf(tail);

    if (!act && /^(?:으로|로|에)(?:만)?(?:좀)?(?:줘|주세요|주실래|줄래)/.test(tail)) {
      const modality =
        /(?:문자|전화|메시지|답장|연락|회신|문의)(?:만|을|를|는|도|은)?(?:앞으로|이제부터|이제|다음부터|다음부턴|지금부터)?$/.exec(
          before,
        );
      if (modality)
        act = {
          action: "contact",
          pos: modality.index - target.stop,
          len: /^(?:문자|전화|메시지|답장|연락|회신|문의)/.exec(modality[0])[0].length,
        };
    }
    // Korean allows a postponed complement, e.g. 연락해 주세요, 새 번호로요.
    // Only accept a short inversion with a directional particle and a complete predicate.
    let predicateStart = target.stop;
    let predicate = tail;
    if (!act && /^(?:으로|로|에)(?:만|요|부탁해요)?[,，]?$/.test(tail)) {
      const inversion = /(?:연락|회신|답장|문자|전화|저장|옮겨|이동|보내|걸어)[가-힣]{0,10}[,，]$/.exec(
        before,
      );
      if (inversion) {
        predicate = inversion[0];
        predicateStart = inversion.index;
        act = actionOf(predicate);
      }
    }
    // A detached directional complement can bind to a request immediately before it.
    if (!act && prior && /^(?:으로|로|에)(?:요|말이야|부탁해)?$/.test(tail) && prior.text.length <= 64) {
      const prevAct = actionOf(prior.text);
      if (
        prevAct &&
        classify(prior.text, prevAct, "").stance === "request" &&
        !/(?:게요|낼게|할게|거야|걸게|보낼게)/.test(prior.text)
      ) {
        predicate = prior.text;
        predicateStart = prior.index - offset;
        act = prevAct;
      }
    }
    if (
      !act &&
      (target.kind !== "unspecified" ||
        /(?:문의|연락|예약|상담|답장|접수)(?:는|은|을|를|만)$/.test(before))
    ) {
      const ellipsis =
        /^(?:으로|로|에)(?:만|마저|따로|계속|이어서)?(해|하)(?=자|주|봐|줘|달|지|면|세요|라|래|고|요|$)/u.exec(
          tail,
        );
      if (ellipsis) act = { action: "contact", pos: ellipsis[0].length - 1, len: 1 };
    }
    if (act?.action === "verify" && /^물어봐/.test(predicate.slice(act.pos)))
      act = { action: "contact", pos: act.pos, len: 3 };
    const skeptical = /(?:하라|오라|달라|보내라)고$/.exec(tail);
    const { stance, hit } =
      skeptical && /^(?:수상|이상|피싱|사칭|사기|이건사기|이거사기)/.test(following)
        ? { stance: "describe", hit: skeptical }
        : classify(predicate, act, before);
    const place = (start, len) => span(offset + predicateStart + start, len);
    if (
      act?.action === "contact" &&
      /^(?:에|로|으로|에는|로는|으로는)(?:먼저|다시|직접)?(?:전화|연락|문자|통화).{0,9}확인/.test(
        tail,
      ) &&
      target.kind === "known"
    ) {
      act = { action: "verify", pos: tail.indexOf("확인"), len: 2 };
    }
    const action = act?.action ?? "mention";
    events.push({
      source: endpoint(from),
      target: endpoint(target),
      action,
      stance,
      verb: act ? place(act.pos, act.len) : null,
      operator: hit ? place(hit.index, hit[0].length) : null,
    });
    from = action === "remove" || (stance === "prohibit" && /말고|않고|대신/.test(tail)) ? target : null;
  }
  const last = nodes.at(-1);
  if (/생각이바뀌|마음이바뀌|없던일로|그건취소/.test(s)) return null;
  return (last?.replaced ||
    (last?.kind === "alternate" &&
      /(?:여기|이쪽|바뀐|바꾼|바꿨|변경|교체|생겼|바뀌었|^(?:는|은|이|가)?(?:\[번호\]|[0-9-]{7,18})?(?:야|이야|예요|입니다|이에요)$)/.test(
        s.slice(last.stop),
      ))) &&
    last.kind === "alternate" &&
    !prohibited.test(s.slice(last.stop))
    ? last
    : null;
}

// A short educational caption applies to just one adjacent sentence. A generic
// word like "주의" elsewhere must not erase an independent redirect.
const caption =
  /^(?:(?:이것은|이건|다음은|아래는|위는|위내용은|예를들어|실제|받은|위의|다음|해당|이런|이|가족|자녀|메신저|스미싱|사칭|피싱|사기|주의|예방|훈련|교육용|가짜|안내|문자|메시지|카톡|대화|수신|발신|전송|내용|의|유형|전화|로|통한|사례|예시)){1,12}(?:예시|예문|사례|사칭문자|피싱문자|스미싱문자)(?:입니다|예요|이에요|야|다|:)?$/u;

/** Classify language, not the sender. The result never includes message or contact strings. */
export function analyzeContact(text) {
  if (typeof text !== "string") throw new TypeError("Expected a string");
  if (text.length > MAX_INPUT_LENGTH) throw new RangeError("Expected at most 2048 UTF-16 code units");
  const { value, span } = normalize(text);
  const events = [];
  let previous = null,
    prior = null;
  const parts = [...value.matchAll(/[^.!?。！？;；•]+/gu)];
  for (const [index, part] of parts.entries()) {
    // An explicit retraction governs the immediately preceding utterance only.
    const cancelled =
      /^(?:그러지말고|(?:아니|아냐|아니야)[,，]?(?:그건)?(?:취소|철회|잊어)|(?:그건|그거|그말은|그요청은|방금말한건|앞의말은|아까말한건|우리팀은|우리는|그내용은|아까한말은)(?:다시|일단)?(?:취소|철회|잊어|무시|해당없|해당이없|없던걸로|없던일로))/u.exec(
        part[0],
      );
    if (cancelled && prior) {
      for (const event of events.slice(prior.first)) {
        if (event.stance === "request") {
          event.stance = "describe";
          event.operator = span(part.index, cancelled[0].length);
        }
      }
    }
    const first = events.length;
    previous = extractClause(
      part[0],
      part.index,
      span,
      cancelled ? null : previous,
      events,
      cancelled ? null : prior,
      parts[index + 1]?.[0] ?? "",
    );
    const current = events.slice(first);
    const description = [parts[index - 1], parts[index + 1]].find(
      (p) => p && p[0].length <= 44 && caption.test(p[0]),
    );
    if (description) {
      for (const e of current) {
        if (e.stance === "request" && e.target.kind === "alternate") {
          e.stance = "describe";
          e.operator = span(description.index, description[0].length);
        }
      }
      previous = null;
    }
    // Only a single explicit path can resolve an otherwise ambiguous pronoun.
    // Do not let a resolved pronoun create an unbounded chain across sentences.
    const sole = current.length === 1 && current[0].source === null ? current[0].target : null;
    const refersBack = /(?:그걸|거기|그리|그쪽|이걸|이쪽|여기|이리)(?:에|로|으로)/.test(part[0]);
    const referent =
      !description &&
      !refersBack &&
      sole &&
      sole.kind !== "unspecified" &&
      sole.span.start >= span(part.index, 1).start &&
      !/^(?:그걸|거기|그리|그쪽|이걸|이쪽|여기|이리)/.test(part[0]) &&
      !/(?:취소|철회|예전공지|사칭|주의|조심|무시|신고|피싱)/.test(part[0])
        ? sole
        : null;
    // An explicit change of modality can share the endpoint without sharing
    // the prohibition ("전화는 말고. 문자로만 ...").
    if (
      referent?.channel === "phone" &&
      current[0].stance === "prohibit" &&
      /(?:전화|문자|통화)/.test(part[0]) &&
      !/신고|사칭|무시|조심/.test(part[0]) &&
      /^(?:문자|전화|통화)(?:로|만|는)(?:만|으로)?(?:연락|보내|답|해|하)/.test(
        parts[index + 1]?.[0] ?? "",
      )
    )
      previous = referent;
    prior = { text: part[0], index: part.index, first, referent };
  }
  const positive = events.filter(
    (e) => e.stance === "request" && e.action !== "remove" && e.action !== "mention",
  );
  const requestsChange = positive.some((e) => e.target.kind === "alternate" && e.action !== "verify");
  const keep = positive.some((e) => e.target.kind === "known");
  const reject = events.some(
    (e) =>
      e.target.kind === "alternate" &&
      (e.stance === "prohibit" || (e.stance === "request" && e.action === "remove")),
  );
  const uncertain = events.some(
    (e) => e.stance === "unclear" || (e.stance === "request" && e.target.kind === "unspecified"),
  );
  const intent = requestsChange
    ? "switch"
    : keep
      ? "keep"
      : reject
        ? "reject"
        : uncertain
          ? "unclear"
          : events.length
            ? "mention"
            : "none";
  return { version: 1, intent, requestsChange, conflict: requestsChange && (keep || reject), events };
}
