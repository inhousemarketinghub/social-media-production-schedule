/* What the buddies say when somebody will not stop poking them, and on a festival. Every line is a pair: Chinese, English. They get angry at the poking, never at the
   person, and they always make up again. The sister product says exactly the same (lib/buddy-moods.ts there): change both. In the page this is window.BuddyMoods. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.BuddyMoods = make(); })(globalThis, function () {
  const TEMPERS = ["cross", "mad", "dance", "sulk", "peace"];
  const TEMPER_LINES = {
    rat: { cross: [["喂！我不是按钮！", "Hey! I am not a button!"], ["再点要加钱了！", "Next one costs extra!"]], mad: [["芝士气到融化了！！", "This cheese is melting!!"], ["够了！我咬人的！", "Enough! I do bite!"]], dance: [["气得脚停不下来！！", "My feet are furious!!"]], sulk: [["在算账，别吵。", "Busy adding up your fine."]], peace: [["算了，请我吃芝士。", "Fine. You owe me cheese."]] },
    ox: { cross: [["慢……慢一点。", "Slow... slow down."], ["哞。会痛的。", "Moo. That hurts a bit."]], mad: [["牛脾气……来了！！", "Here comes... the bull!!"], ["我很少生气……现在有！", "I never get mad... until now!"]], dance: [["哞！气到……要跳舞！", "Moo! So mad... I dance!"]], sulk: [["哞……不想讲话。", "Moo... not talking."]], peace: [["好了……气完了。", "There... all calm again."]] },
    tiger: { cross: [["还点？！我记住你了！", "Still poking?! Noted!"], ["手拿开！我数到三！", "Hands off! I count to three!"]], mad: [["吼！！你惹到老虎了！！", "ROAR!! Wrong tiger!!"], ["火山爆发啦！！", "The volcano is erupting!!"]], dance: [["老虎发火，舞步更凶！！", "Angry tiger, angry moves!!"]], sulk: [["哼！不看你！", "Hmph! Not looking!"]], peace: [["……下次轻一点啦。", "...gentler next time, okay?"]] },
    rabbit: { cross: [["诶诶诶，头晕。", "Eh, eh, eh. Dizzy."], ["你在敲门吗？", "Are you knocking?"]], mad: [["我……我在生气！是吧？", "I am... angry! Am I?"], ["兔子急了会跳的！！", "An angry rabbit jumps!!"]], dance: [["咦？我怎么气到跳舞？", "Wait, why am I dancing?!"]], sulk: [["耳朵关掉了。", "My ears are closed."]], peace: [["咦，我刚才气什么？", "Huh, what was I mad about?"]] },
    dragon: { cross: [["请停止。这是第一次警告。", "Kindly stop. First warning."], ["先生不是门铃。", "A gentleman is no doorbell."]], mad: [["失礼！要喷火了！！", "Rude! Fire incoming!!"], ["本人的风度，用完了！", "I am out of composure!"]], dance: [["本人以舞蹈表示抗议！", "I protest, through dance!"]], sulk: [["现在不接受预约。", "No appointments right now."]], peace: [["咳。刚才是意外。", "Ahem. That never happened."]] },
    snake: { cross: [["你点够了没。", "Are you done yet."], ["手指很闲嘛。", "Idle finger, I see."]], mad: [["嘶！！别逼我打结！", "Hiss!! I will tie a knot!"], ["冷血动物也会发火！！", "Even cold blood boils!!"]], dance: [["不骂了，直接扭给你看。", "No words. Only wiggles."]], sulk: [["已读，不回。", "Read. No reply."]], peace: [["行，冷静完了。", "Fine. Cooled down."]] },
    horse: { cross: [["停停停！刹车！", "Whoa whoa! Brakes!"], ["我又不是油门！！", "I am no gas pedal!!"]], mad: [["啊啊啊我要踢了！！", "Aaah I am going to kick!!"], ["脱缰了！！快闪开！！", "Off the leash!! Move!!"]], dance: [["气到想跳舞！！让开！！", "So mad I must dance!!"]], sulk: [["我在马厩，勿扰！", "In my stable. Go away!"]], peace: [["跑一圈，气没了！", "One lap and I am over it!"]] },
    goat: { cross: [["咩……人家在睡……", "Baa... I was sleeping..."], ["毛都被点平了……", "You flattened my wool..."]], mad: [["起床气……爆炸！！", "Woke up... furious!!"], ["咩！！！不睡了！！", "BAA!!! No more sleep!!"]], dance: [["咩！跳到气消才睡！！", "Baa! Dancing it off!!"]], sulk: [["棉花糖，已关门。", "This cotton is closed."]], peace: [["嗯……气睡着了。", "Mm... the anger fell asleep."]] },
    monkey: { cross: [["保安！这里有人！", "Security! Over here!"], ["签名没有，别戳。", "No autographs, no poking."]], mad: [["我要罢演！！", "I quit this show!!"], ["叫我经纪人来！！现在！", "Get my agent!! Now!"]], dance: [["灯光！这支舞叫生气！", "Lights! This one is rage!"]], sulk: [["本星不接受采访。", "The star has no comment."]], peace: [["好吧，再给你一场。", "Okay, one more show for you."]] },
    rooster: { cross: [["抗议！严重抗议！", "Protest! Strong protest!"], ["鸡冠都被你点歪了！", "My comb is crooked now!"]], mad: [["喔喔喔！！反了你了！！", "COCK-A-DOODLE-NO!!"], ["全体注意！我炸毛了！！", "Attention! Feathers up!!"]], dance: [["全体看好！怒舞一支！！", "Eyes here! Fury dance!!"]], sulk: [["明天不叫你起床！", "No wake-up call tomorrow!"]], peace: [["哼，下不为例！", "Hmph, just this once!"]] },
    dog: { cross: [["呜……有点痛诶。", "Ow... that hurts a little."], ["这个不好玩了啦！", "This game is not fun!"]], mad: [["汪！！我真的生气了！", "WOOF!! I am really mad!"], ["坏坏！布丁要抖了！！", "Bad! This pudding shakes!!"]], dance: [["汪！气到跳起来啦！！", "Woof! Mad dancing!!"]], sulk: [["不摇尾巴了。哼。", "No tail wags. Hmph."]], peace: [["好啦，还是最喜欢你！", "Okay, still my favourite!"]] },
    pig: { cross: [["别戳，馅要跑了！", "Stop, the filling moves!"], ["我是汤包，不是鼓！", "I am a bun, not a drum!"]], mad: [["破皮了！！汤很烫！！", "It burst!! Hot soup!!"], ["蒸气全开！！", "Full steam!!"]], dance: [["馅都跳热了！还在气！", "Dancing till I boil over!"]], sulk: [["盖子盖上了。", "The lid is on."]], peace: [["吃一口就不气了。", "One bite and I forgive you."]] },
  };
  /**
   * One greeting each, per festival. Raya is said plainly by all of them, without jokes about food, faith or animals; the
   * same goes for what they wear (`BARE` in components/buddy/wear.ts).
   */
  const FEST_LINES = {
    newyear: {
      rat: ["{y}，第一口芝士！", "First cheese of {y}!"], ox: ["{y} 快乐……慢慢来。", "Happy {y}... no rush."], tiger: ["{y}！照样凶！吼！", "{y}! Still roaring!"], rabbit: ["已经 {y} 了？真的？", "It is {y} already? Really?"],
      dragon: ["已更新至 {y} 版。", "Updated to version {y}."], snake: ["{y}。换年，不换我。", "{y}. Same old me."], horse: ["{y} 起跑！！冲！！", "{y}! On your marks! Go!!"], goat: ["{y}……睡醒再开始。", "{y}... right after this nap."],
      monkey: ["{y} 新一季，我主演！", "Season {y}, starring me!"], rooster: ["喔喔！{y} 第一声！", "First crow of {y}!"], dog: ["{y} 也要跟着你！", "With you all through {y}!"], pig: ["{y} 第一顿吃什么？", "First meal of {y}?"],
    },
    cny: {
      rat: ["恭喜发财，芝士拿来！", "Gong xi! Pay me in cheese!"], ox: ["恭喜发财……哞。", "Gong xi fa cai... moo."], tiger: ["红包拿来！不然咬你！", "Ang pow! Or I bite!"], rabbit: ["恭喜恭喜！是今天吧？", "Gong xi! It is today, right?"],
      dragon: ["恭贺新禧，万事如意。", "Wishing you prosperity."], snake: ["恭喜。红包，匀一点。", "Gong xi. Share the ang pow."], horse: ["马到成功！！冲啊！！", "Success at full gallop!!"], goat: ["三羊开泰……先睡一下。", "Good fortune... after a nap."],
      monkey: ["恭喜！红包放墨镜后。", "Gong xi! Tips welcome."], rooster: ["大吉大利！喔喔！", "Luck and more luck! Crow!"], dog: ["旺旺！恭喜发财！", "Woof woof! Gong xi fa cai!"], pig: ["年糕！鱼生！恭喜！", "Yee sang! Gong xi!"],
    },
    valentine: {
      rat: ["送你一颗芝士心。", "A cheese heart for you."], ox: ["花……送给你。", "This flower... for you."], tiger: ["才、才不是特地送你！", "N-not that I care!"], rabbit: ["心？我刚刚还拿着。", "A heart? I just had it."],
      dragon: ["请收下。这很正式。", "Please accept. Formally."], snake: ["抱你？我会缠很久。", "A hug? I hold on long."], horse: ["心跳爆表啦！！", "Heartbeat off the charts!!"], goat: ["抱枕借你一半……", "Half my pillow is yours..."],
      monkey: ["粉丝情书又满了。", "Fan letters. Again."], rooster: ["今天很吵，因为爱！", "Loud today, out of love!"], dog: ["最喜欢你！天天都是！", "Love you! Every single day!"], pig: ["巧克力！一起吃！", "Chocolate! Let us share!"],
    },
    raya: {
      rat: ["Selamat Hari Raya！祝福你！", "Selamat Hari Raya!"], ox: ["佳节愉快……慢慢团圆。", "Take it slow with family."], tiger: ["佳节快乐！路上小心！", "Happy Raya! Drive safe!"], rabbit: ["开门迎客？我来了！", "Open house? Here I am!"],
      dragon: ["谨祝佳节平安。", "Wishing you a blessed Raya."], snake: ["佳节愉快。好好休息。", "Happy Raya. Rest well."], horse: ["回家路上！平安！！", "Safe trip home!!"], goat: ["放假了……真好。", "A holiday... lovely."],
      monkey: ["新衣很帅，合照！", "New outfit! Photo time!"], rooster: ["早安！佳节快乐！", "Good morning! Happy Raya!"], dog: ["祝你和家人佳节快乐！", "Happy Raya to your family!"], pig: ["祝大家佳节愉快！", "Warm wishes to everyone!"],
    },
    dragonboat: {
      rat: ["粽子里有芝士吗？", "Any cheese in the dumpling?"], ox: ["端午安康……哞。", "Peaceful Dragon Boat... moo."], tiger: ["划！给我用力划！", "Row! Row harder!"], rabbit: ["绑这么紧，怎么开？", "How do I untie this?"],
      dragon: ["龙舟，本人的专场。", "A dragon boat. My event."], snake: ["雄黄酒？免了。", "Realgar wine? I will pass."], horse: ["划船比赛！我用跑的！！", "Boat race!! I will run it!!"], goat: ["粽叶当被子刚好……", "Bamboo leaf, nice blanket..."],
      monkey: ["船头那个位置是我的。", "The bow seat is mine."], rooster: ["咚咚咚！听我鼓声！", "Boom boom! Follow my drum!"], dog: ["一起划！你坐前面！", "Row together! You go first!"], pig: ["咸的甜的我都要！", "Salty, sweet, I want both!"],
    },
    midautumn: {
      rat: ["月亮，好大一块芝士！", "The moon! So much cheese!"], ox: ["月亮……圆圆的。", "The moon... so round."], tiger: ["月饼！双黄的归我！", "Mooncake! Two yolks! Mine!"], rabbit: ["我亲戚住在上面。", "My cousin lives up there."],
      dragon: ["中秋佳节，敬请赏月。", "Kindly enjoy the moon."], snake: ["灯笼拿好，别烧到。", "Mind that lantern."], horse: ["奔月！谁跟我来！！", "To the moon!! Who is in!!"], goat: ["月光好适合睡觉……", "Moonlight is for sleeping..."],
      monkey: ["月光，打我这边。", "Moonlight, on me please."], rooster: ["今晚不叫，陪你赏月！", "No crowing. Just the moon!"], dog: ["嗷呜！月亮和你都在！", "Awoo! The moon and you!"], pig: ["月饼切四份，我三份。", "Mooncake: most of it is mine."],
    },
    merdeka: {
      rat: ["Merdeka！芝士自由！", "Merdeka! Freedom! Cheese!"], ox: ["Merdeka……哞哞哞。", "Merdeka... moo, moo, moo."], tiger: ["马来西亚虎！在此！", "The Malayan tiger is here!"], rabbit: ["花很红，好看吗？", "Red flower. Does it suit me?"],
      dragon: ["马来西亚，生日快乐。", "Happy birthday, Malaysia."], snake: ["Merdeka。放假最好。", "Merdeka. Best with a break."], horse: ["Merdeka！！！再一次！！", "Merdeka!!! One more time!!"], goat: ["Merdeka……自由地睡。", "Merdeka... free to nap."],
      monkey: ["大红花，配我刚好。", "Hibiscus. It suits a star."], rooster: ["喊三声！Merdeka！", "Say it with me! Merdeka!"], dog: ["我爱马来西亚！和你！", "I love Malaysia! And you!"], pig: ["Merdeka！吃遍全国！", "Merdeka! Food tour!"],
    },
    halloween: {
      rat: ["不给芝士就捣蛋！", "Cheese or trick!"], ox: ["哞……呜。吓到吗？", "Moo... boo. Scared?"], tiger: ["吼！怕了吧？快说怕！", "Roar! Scared? Say yes!"], rabbit: ["鬼？那是我的影子。", "A ghost? Oh, my shadow."],
      dragon: ["帽子是魔法，请勿触摸。", "A magic hat. Do not touch."], snake: ["我不用扮，就够吓人。", "I need no costume."], horse: ["鬼来了！！快跑！！", "A ghost!! Run!!"], goat: ["扮成枕头……不吓人。", "I came as a pillow..."],
      monkey: ["今晚我演吸血鬼。", "Tonight I play the vampire."], rooster: ["喔呜！半夜鸡叫！", "Cock-a-doodle-boo!"], dog: ["糖果！我保护你！", "Candy! I will guard you!"], pig: ["糖果全部进肚子！", "All candy in my belly!"],
    },
    deepavali: {
      rat: ["灯好亮，藏不住了！", "So bright! Nowhere to hide!"], ox: ["Deepavali 快乐……", "Happy Deepavali... so warm."], tiger: ["光明必胜！吼！", "Light wins! Roar!"], rabbit: ["好多灯，我数丢了。", "I lost count of the lights."],
      dragon: ["愿光明常伴左右。", "May light be with you."], snake: ["灯很美。节日快乐。", "Lovely lights. Happy day."], horse: ["灯灯灯！！好亮！！", "Lights lights lights!!"], goat: ["暖暖的光……好舒服。", "Warm light... so cosy."],
      monkey: ["这灯光，懂我。", "Finally, proper lighting."], rooster: ["节日快乐！灯都点上！", "Happy Deepavali! Lights on!"], dog: ["我的光就是你！", "You are my light!"], pig: ["甜点我来！Murukku！", "Sweets! Murukku! Yes!"],
    },
    christmas: {
      rat: ["圣诞老人，我要芝士！", "Dear Santa: cheese!"], ox: ["圣诞快乐……叮铃。", "Merry Christmas... jingle."], tiger: ["礼物呢？！快拆！", "Presents?! Open them now!"], rabbit: ["烟囱……我卡住了。", "The chimney... I am stuck."],
      dragon: ["圣诞快乐。礼已备妥。", "Merry Christmas. Gift ready."], snake: ["雪？太冷了。抱暖炉。", "Snow? Pass me the heater."], horse: ["我来拉雪橇！！让开！", "I pull the sleigh!! Go!!"], goat: ["雪地……像我的床。", "Snow... it looks like my bed."],
      monkey: ["圣诞帽？我戴最好看。", "Santa hat? Best on me."], rooster: ["叮叮当！听我唱！", "Jingle bells! I sing lead!"], dog: ["最好的礼物是你！", "You are the best present!"], pig: ["火鸡留给我一只腿！", "Save me a big dinner!"],
    },
  };
  const HAND_LINES = {
    rat: { off: [["关了，芝士先收好。", "Off. The cheese is locked up."], ["啪，这条不花钱了。", "Click. This one stops nibbling."]], on: [["打开了，盯紧它花钱。", "It is on. Watch the spend."], ["开了！去找客人！", "On! Go find customers!"]], bin: [["做完的，我叼走啦。", "Done one? I will carry it off."], ["悄悄搬走，没人看见。", "Sneaking this card away."]] },
    ox: { off: [["关掉了……让它歇歇。", "Switched off... let it rest."], ["这条……先停一下。", "This one... takes a break."]], on: [["打开了……慢慢来。", "Switched on... steady now."], ["开工……我陪它。", "Back to work... with me."]], bin: [["做完了……丢出去。", "Finished... out it goes."], ["嘿……这张扔远一点。", "Heave... a good long throw."]] },
    tiger: { off: [["关！这条不准动！", "Off! This one stays put!"], ["按掉了！停！", "Pressed it! Full stop!"]], on: [["开！给我冲！", "On! Now charge!"], ["打开了！别丢我的脸！", "It is on! Make me proud!"]], bin: [["做完了？揉掉！", "Done? Crumple it!"], ["揉成一团，投篮！", "Scrunch it up and shoot!"]] },
    rabbit: { off: [["关掉了，对吧？", "That is off now, right?"], ["啪，灯灭了。", "Click. Lights out."]], on: [["亮了亮了！打开了！", "It lit up! It is on!"], ["我按对了吗？开了耶。", "Did I press right? It is on."]], bin: [["变！卡片不见了。", "Poof! The card is gone."], ["咦，卡片变去哪了？", "Huh, where did the card go?"]] },
    dragon: { off: [["此条，暂时退场。", "This one leaves the stage."], ["关。留一点悬念。", "Off. Keep them waiting."]], on: [["开。该它上场了。", "On. Its turn to shine."], ["灯亮，请开始表演。", "Lights on. Do perform."]], bin: [["这张完成了，烧掉。", "Completed. Let it burn."], ["一口火，清干净。", "One breath and it is gone."]] },
    snake: { off: [["关了，不多花一分。", "Off. Not a cent more."], ["停了。安静多了。", "Stopped. Much quieter."]], on: [["开了，数字见真章。", "On. Let the numbers talk."], ["打开了，我会盯着。", "On. I am watching it."]], bin: [["做完，卷起来丢。", "Done. Rolled up and binned."], ["清掉一张，下一张。", "One card cleared. Next."]] },
    horse: { off: [["刹车！这条停了！", "Brakes! This one stopped!"], ["关掉了！进站休息！", "Off! Pit stop!"]], on: [["开了！出发出发！", "On! Go go go!"], ["油门踩下去！", "Foot down! Off we go!"]], bin: [["做完了！一脚踢飞！", "Done! Kicked it away!"], ["看我后腿！射门！", "Back leg... and goal!"]] },
    goat: { off: [["关了……它可以睡了。", "Off... it can sleep now."], ["好安静……这条停了。", "So quiet... this one is off."]], on: [["开了……醒醒啦。", "On... time to wake up."], ["它醒了，我还困。", "It is awake. I am not."]], bin: [["做完的卡片……好吃。", "A finished card... tasty."], ["嚼嚼……这张没了。", "Munch... that one is gone."]] },
    monkey: { off: [["卡！这条先收工。", "Cut! This one takes five."], ["关灯，演员休息。", "Lights off, actors rest."]], on: [["开机！这条上场！", "Action! This one is on!"], ["打开了，看它表演。", "Switched on. Show time."]], bin: [["完成！踩着它冲浪！", "Done! I am surfing it out!"], ["卡片滑走，我也走。", "Off slides the card, and me."]] },
    rooster: { off: [["这条，熄灯就寝！", "This one, lights out!"], ["关好了！检查完毕！", "Off! Checked and confirmed!"]], on: [["起床！这条上班了！", "Rise! This one is on duty!"], ["打开了！准时开工！", "On! Right on time!"]], bin: [["做完的，吹走！", "Done ones, blow away!"], ["呼！桌面要干净！", "Whoosh! Keep it tidy!"]] },
    dog: { off: [["关好啦，我守着它。", "It is off. I will guard it."], ["按好了！它睡着了。", "Pressed it! It is asleep."]], on: [["打开了！它醒啦！", "It is on! It woke up!"], ["开啦开啦！去玩！", "On, on! Off to play!"]], bin: [["做完啦！我叼去丢！", "Done! I will take it out!"], ["这张交给我，汪！", "Leave this card to me, woof!"]] },
    pig: { off: [["关火，这条先盖着。", "Heat off, lid on this one."], ["关了，留着等下。", "Off. Saving it for later."]], on: [["开火！这条下锅！", "Heat on! In it goes!"], ["打开了，闻起来不错。", "On. Smells good already."]], bin: [["做完的卡片，我吃掉。", "Finished card? I will eat it."], ["嗝，这张清掉了。", "Burp. That one is cleared."]] },
  };
  /** The last day of the old year. {x}: the year that ends, {y}: the one that begins. */
  const EVE_LINES = {
    rat: ["{x} 的芝士，吃光它！", "Finish the {x} cheese!"], ox: ["{x} 辛苦了……哞。", "Well done, {x}... moo."], tiger: ["{x} 最后一天！别松！", "Last day of {x}! Hold on!"], rabbit: ["明天是 {y}？别骗我。", "Tomorrow is {y}? No way."],
    dragon: ["{x} 年，圆满收官。", "{x}, closed with honours."], snake: ["{x}，就到这里吧。", "{x}. That will do."], horse: ["{x} 最后冲刺！！", "Final sprint of {x}!!"], goat: ["睡一觉，就 {y} 了。", "One nap and it is {y}."],
    monkey: ["{x} 完结，掌声呢？", "{x}, the finale. Applause?"], rooster: ["倒数！{y} 快到了！", "Countdown! {y} is near!"], dog: ["谢谢你陪我过 {x}！", "Thank you for {x}! Woof!"], pig: ["{x} 最后一顿，吃饱！", "Last dinner of {x}! Eat up!"],
  };
  /** Chinese New Year, in the year of this buddy's own animal. */
  const YEAR_LINES = {
    rat: ["鼠年到，今年我当家！", "Year of the Rat. My year!"], ox: ["牛年……轮到我了。", "Year of the Ox... my turn."], tiger: ["虎年！今年我最大！", "Year of the Tiger! Mine!"], rabbit: ["兔年？啊，是我的年！", "Rabbit year? Oh, that is me!"],
    dragon: ["龙年大吉，今年我值班。", "Dragon year. I am on duty."], snake: ["蛇年。不急，有一整年。", "Snake year. No rush at all."], horse: ["马年！！我的主场！！", "Horse year!! My home track!!"], goat: ["羊年到……我特地没睡。", "Goat year... I stayed awake."],
    monkey: ["猴年，主角当然是我！", "Monkey year. Starring me!"], rooster: ["鸡年大吉！我来报喜！", "Rooster year! Good news!"], dog: ["狗年旺旺！陪你一整年！", "Dog year! All yours, woof!"], pig: ["猪年！福气满满一碗！", "Pig year! Luck by the bowl!"],
  };
  /** The same buddy when nobody chose it: it says why it is there. */
  const VISIT_LINE = ["今年是我的年，来拜年！", "It is my year. Just visiting!"];
  /** While it holds its nose and fans you away (the dance "fan"): it is fond of you, and that finger smells. */
  const FAN_LINES = {
    rat: ["芝士都没你这么臭！", "Even cheese smells better!"], ox: ["哞……谁没洗手？", "Moo... who skipped the soap?"], tiger: ["臭臭的手指，走开！", "Stinky finger, go away!"], rabbit: ["咦？哪里臭臭的？", "Huh? What is that smell?"],
    dragon: ["恕我直言，有点味道。", "Pardon me, but that smell."], snake: ["爱你归爱你，好臭。", "I love you. You stink."], horse: ["好臭好臭！快通风！！", "So stinky! Open a window!!"], goat: ["咩……被你熏醒了……", "Baa... the smell woke me."],
    monkey: ["本星闻到了……是你！", "The star smells it... you!"], rooster: ["空气警报！快去洗手！！", "Air alarm! Wash your hands!"], dog: ["汪！爱你，可是你臭！", "Woof! Love you, but stinky!"], pig: ["连我都觉得臭诶！", "Even I think it stinks!"],
  };
  /** What this buddy says for one of these (`e`), in that language. `fest`: the festival that is on. `year`: it is the animal of the year, one of the person's own or a guest. `begins`: at New Year, the year that begins, and whether it has yet to. */
  function moodLines(lang, kind, e, fest, year = null, begins) {
    const l = e === "fan" ? [FAN_LINES[kind]] : e === "fest" ? (!fest ? [] : year === "guest" ? [VISIT_LINE] : year === "own" ? [YEAR_LINES[kind]] : [(fest === "newyear" && begins?.eve ? EVE_LINES : FEST_LINES[fest])[kind]]) : e === "off" || e === "on" || e === "bin" ? HAND_LINES[kind][e] : TEMPER_LINES[kind][e];
    const y = begins?.year ?? new Date().getFullYear();
    return l.map((p) => p[lang === "zh" ? 0 : 1].replace("{x}", String(y - 1)).replace("{y}", String(y)));
  }

  return { TEMPERS, TEMPER_LINES, FAN_LINES, FEST_LINES, EVE_LINES, YEAR_LINES, VISIT_LINE, moodLines };
});
