(function () {
  "use strict";

  // =====================================================================
  // LEVELS & 456 COMPLETE BASE CARDS (12 DECKS // 47 STANDARD + 17 ADULT 18+ IN TRUTH OR DARE)
  // =====================================================================
  const LEVEL_INFO = {
    "1": {
        "name": "Glimpses",
        "tag": "LEVEL 1 • GLIMPSES",
        "desc": "First impressions, playful reads, and the everyday quirks people notice first."
    },
    "2": {
        "name": "Bonds",
        "tag": "LEVEL 2 • BONDS",
        "desc": "Unspoken chemistry, shared turning points, and the quiet moments that build real trust."
    },
    "3": {
        "name": "Depths",
        "tag": "LEVEL 3 • DEPTHS",
        "desc": "Late-night honesty, real growth, and what you want to carry forward from tonight."
    }
};

  const DECKS = [
    {
        "id": "d01",
        "kind": "classic",
        "level": 1,
        "title": "First Impressions",
        "desc": "Playful read-the-room observations, initial vibes, and how you come across before people really know you.",
        "cards": [
            "What was your first impression of [Friend], and what turned out wrong?",
            "What vibe do you think you give off when you first meet someone?",
            "If you didn't know [Friend], what job or hobby would you guess they have?",
            "Between [Friend A] and [Friend B], who looks harder to approach at first?",
            "What do people almost always assume about you that's completely wrong?",
            "How can you tell when [Friend] is in a really good mood?",
            "If a stranger saw your lock screen and top emojis, what would they guess about you?",
            "Who here looks the calmest outside, even when they're panicking inside?",
            "What was the first green flag you noticed about [Friend]?",
            "Are you easier or harder to read than you think?",
            "Between [Friend A] and [Friend B], who would be better at keeping a secret mission hidden?",
            "What compliment do strangers give you that's different from what close friends say?",
            "If someone watched your face while you heard wild gossip, what would they think?",
            "Does [Friend] seem like they were a rule-follower or a troublemaker growing up?",
            "How are you different over text compared to talking in person?",
            "Between [Friend A] and [Friend B], who would a stranger trust to watch their bag at a café?",
            "If someone judged you just by your shoes today, what would they guess about you?",
            "What did you assume [Friend]'s job or major was before you knew for sure?",
            "When you're quiet, do people think you're shy, judging them, or just relaxed?",
            "What stereotype about your birth order or zodiac sign doesn't fit you at all?",
            "Ask [Friend]: what's one word you'd use to describe me to a stranger?",
            "Who here looks like they always carry a power bank and painkillers — and do they?",
            "What compliment from a stranger do you still remember years later?",
            "Between [Friend A] and [Friend B], who seems harder to surprise with a secret party?",
            "What does your body language give away before you even speak?",
            "What kind of book, show, or podcast does [Friend] look like they'd be into?",
            "What's the funniest wrong guess someone made about your background or hobbies?",
            "Do I seem like someone who decides with my head or my gut?",
            "What little sign shows that [Friend] is genuinely excited about something?",
            "If you met yourself tonight for the first time, what would you think of you?",
            "Who here could best talk their way into a fully booked restaurant?",
            "What side of you only comes out when you feel totally safe around someone?",
            "What's one thing about [Friend] that surprised you once you got to know them?",
            "If [Friend] walked into a party full of strangers, what would they do first?",
            "What's one word you'd use to describe [Friend]'s style or vibe today?",
            "What movie or TV character reminds you most of [Friend]?"
        ]
    },
    {
        "id": "d02",
        "kind": "classic",
        "level": 1,
        "title": "Everyday Sparks",
        "desc": "Curious habits, low-stakes quirks, personal taste, and the subtle tells that make you unmistakably you.",
        "cards": [
            "What small habit always saves a bad day for you?",
            "How can people tell when your social battery hits zero?",
            "What random topic could you talk about for 10 minutes with no prep?",
            "How different is your texting style from how you talk around [Friend]?",
            "Between [Friend A] and [Friend B], who is pickier about where the group eats?",
            "What harmless habit of yours would confuse a new roommate?",
            "What song, smell, or meal instantly brings back an old memory?",
            "When you're stressed, do you start organizing, go quiet, or crack jokes?",
            "What boring chore do you secretly enjoy doing?",
            "If [Friend] were a TV character, what would their catchphrase be?",
            "What small treat under $20 always makes your day feel better?",
            "If [Friend] planned your weekend, what's the best thing they'd include?",
            "What's your go-to excuse when you want to leave a hangout early?",
            "What message or notification stresses you out the fastest?",
            "How does [Friend] act when they're secretly tired during a hangout?",
            "What weird little thing do you do home alone that nobody here knows about?",
            "Between [Friend A] and [Friend B], who is better at small talk with someone's parents?",
            "What word or phrase do you overuse in texts to sound nicer?",
            "On a free night with no plans, what do you plan to do vs. actually do?",
            "What chore do you put off until the absolute last minute every week?",
            "Ask [Friend]: what's my most predictable order or habit when we hang out?",
            "What mood do you usually hide behind jokes when people ask how you are?",
            "What small morning habit makes the rest of your day go better?",
            "In an emergency, are you the planner, the calm one, or the one making jokes?",
            "What tab or note has been open on your phone for months because you haven't finished it?",
            "Between [Friend A] and [Friend B], who is quicker to say no to plans?",
            "What everyday social situation still feels awkward to you?",
            "What do you spend money on with zero guilt?",
            "How do your texts change once you get really close to someone?",
            "What personal rule do you always follow that nobody else knows about?",
            "Ask [Friend]: what role do I usually fall into when a group can't decide?",
            "How did you try to act cool when you were younger that you've finally outgrown?",
            "What's [Friend]'s go-to comfort food or drink order?",
            "What's one small thing that always puts [Friend] in a good mood?",
            "If you and [Friend] had a free Sunday with no plans, what would you end up doing?",
            "What's a funny little habit [Friend] does without even realizing it?",
            "If you needed cheering up fast, what would [Friend] do to make you laugh?",
            "Ask [Friend]: what's something small we should definitely do together soon?"
        ]
    },
    {
        "id": "d03",
        "kind": "classic",
        "level": 2,
        "title": "Unspoken Chemistry",
        "desc": "Relational dynamics, candid appreciation, and the quiet ways friendships click into place.",
        "cards": [
            "When did you first feel you could fully be yourself around [Friend]?",
            "What energy does [Friend] bring that instantly makes a room better?",
            "Between [Friend A] and [Friend B], who notices first when someone isn't okay?",
            "What small moment with [Friend] did they probably forget, but you still remember?",
            "What kind of honesty from a friend hurts at first, but builds more trust?",
            "If you needed blunt advice at midnight instead of comfort, what would you ask [Friend]?",
            "How do [Friend A] and [Friend B] show they care in totally different ways?",
            "What's something you've gotten better at saying no to this past year?",
            "What topic gets [Friend] talking the fastest and most excited?",
            "How do you show someone you care when words feel awkward?",
            "What's one thing about [Friend] they don't give themselves nearly enough credit for?",
            "If [Friend A] and [Friend B] hosted a podcast together, what would it be about?",
            "What makes an apology feel real to you — saying sorry, explaining why, or changing?",
            "When did someone last make you feel really heard without trying to fix anything?",
            "What's something honest that still feels scary to admit, even to close friends?",
            "Tell [Friend] about a time you respected how they stood up for themselves.",
            "What feeling did you used to hide growing up that you're more open about now?",
            "When you go quiet or pull back, what do you wish someone would notice?",
            "Between [Friend A] and [Friend B], who is better at giving honest feedback kindly?",
            "What compliment do you always laugh off or joke away?",
            "What's been on your mind this month that hasn't come up in casual chats?",
            "Ask [Friend]: when have you felt closest to me in our friendship so far?",
            "When did you realize saying no isn't selfish, just healthy?",
            "What are you handling right now that takes more courage than people realize?",
            "What makes you feel safe enough to disagree with someone you care about?",
            "Tell [Friend] one quality that makes people feel comfortable opening up to them.",
            "When you're tough on yourself, whose standards are you usually trying to meet?",
            "What small loyal act from a friend meant a lot to you, even if they forgot it?",
            "What helps you most when you start doubting yourself?",
            "What part of your past used to feel embarrassing, but now makes you proud?",
            "What part of your week would feel easier if you stopped pretending everything is fine?",
            "What small act from a friend means more to you than a big speech?",
            "Tell [Friend] one thing they're really good at that you've always noticed.",
            "What's a memory with [Friend] that always makes you smile?",
            "If you had to call [Friend] for advice, what topic would you trust them with most?",
            "Tell [Friend] one thing you appreciate about how they treat people."
        ]
    },
    {
        "id": "d04",
        "kind": "classic",
        "level": 2,
        "title": "Shared Turning Points",
        "desc": "Formative stories, pivots, and the moments that changed how you trust or show up for people.",
        "cards": [
            "What small moment seemed minor at the time, but ended up changing a lot?",
            "What taught you the difference between casual friends and real friends?",
            "When was the last time you surprised yourself with how calmly you handled something hard?",
            "During a rough week, what help do you actually want vs. what people usually do?",
            "What rejection or 'no' turned out to be a good thing later?",
            "Who showed you the kind of loyalty or kindness you still try to copy?",
            "What opinion have you changed recently that your younger self was sure about?",
            "Tell [Friend] about a scary risk you took that you're glad you went for.",
            "What tough conversation actually made a relationship stronger instead of breaking it?",
            "When do you feel understood without having to explain yourself?",
            "Between [Friend A] and [Friend B], whose way of handling big changes do you admire?",
            "What hard lesson about trust took you the longest to learn?",
            "What quiet realization changed your path without anyone noticing at first?",
            "When did you walk away from something that looked great, just because it felt wrong?",
            "What truth about adult friendships do you wish people talked about more?",
            "Ask [Friend]: what hard choice from your past clearly paid off?",
            "What bad habit of yours do you catch much faster now than before?",
            "What did you used to judge people for until the exact same thing happened to you?",
            "Between [Friend A] and [Friend B], what one rule or value would neither of them break?",
            "What did you once agree to just to keep the peace that you'd never agree to again?",
            "If you didn't care what anyone thought, what would you change about your life first?",
            "What family habit or rule did you decide not to pass on?",
            "Tell [Friend] about a time their honesty or courage made you braver too.",
            "When did changing your mind feel like growing up instead of losing?",
            "What hard truth have you been avoiding lately?",
            "What did a past goal cost you — and was it worth it?",
            "How do you tell the difference between healthy loyalty and a one-sided friendship?",
            "Ask [Friend]: what's one leap you think I'm ready for, even if I'm hesitating?",
            "What mistake taught you more about yourself than any win did?",
            "What have you stopped explaining to people who don't want to get it?",
            "When were you proud of telling a hard truth kindly instead of ghosting?",
            "If your future self sat here right now, what worry would they tell you to drop?",
            "Ask [Friend]: what's a small choice from the last few years that worked out great?",
            "Tell [Friend] about a moment when they showed up for you and it meant a lot.",
            "What's something you've learned from watching how [Friend] handles stress?",
            "Ask [Friend]: what's one thing you're proud of getting through in the past year?",
            "What's one thing you and [Friend] agree on way more than most people?",
            "Tell [Friend] one way you've seen them grow since you first met."
        ]
    },
    {
        "id": "d05",
        "kind": "classic",
        "level": 3,
        "title": "After Hours",
        "desc": "Late-night honesty, quiet fears, and the truths we rarely say out loud before midnight.",
        "cards": [
            "What's been stressing you out lately that you didn't want to bother anyone with?",
            "When you say 'I'm fine, just busy,' what's usually the honest answer?",
            "What fear about the future hits you most when everything gets quiet?",
            "Where in your life are you acting confident even though you're unsure?",
            "What apology did you never get that you had to let go of on your own?",
            "When was the last time you felt lonely even though you were surrounded by people you like?",
            "What side of yourself do you hide until you're sure someone won't judge you?",
            "Give [Friend] one honest update on how life actually feels right now.",
            "What expectation from family, work, or yourself are you tired of chasing?",
            "What kind words do you secretly wish you heard more, even if you'd shrug them off?",
            "What decision have you been putting off because you already know what it'll take?",
            "If nobody here would judge you, what worry would feel good to say out loud?",
            "What answer from someone tonight stuck with you even after we moved on?",
            "Looking around this table, what do you think brought this group together?",
            "Tell [Friend] one way they've changed how you see things.",
            "What part of your younger self are you glad is still alive in you?",
            "How do you define a 'good year' now compared to five years ago?",
            "Ask [Friend]: what small thing about me hasn't changed since we first met?",
            "How fast or slow do you wish your life felt right now — and how close are you?",
            "What shared moment with [Friend A] or [Friend B] still makes you smile every time?",
            "What has friendship given you lately that work or romance never could?",
            "When do you feel most relaxed and in the moment with people?",
            "What small good moment from this week deserves a shout-out?",
            "Tell [Friend] one thing you admire about how they handle tough times.",
            "What question from tonight will you still be thinking about tomorrow?",
            "What stressful chase did you give up for peace — and never regret?",
            "Ask [Friend]: what flaw of mine are you way kinder about than I am?",
            "How do you still make time for friends when life gets crazy busy?",
            "What used to look like 'success' to you that doesn't impress you anymore?",
            "Who brings out the best side of you without making you feel judged?",
            "What truth about yourself felt lighter the moment you said it out loud tonight?",
            "If tonight had one word to sum up the mood here, what would it be?",
            "Tell [Friend] one thing you hope goes really well for them this year.",
            "Ask [Friend]: what's been taking up most of your headspace lately?",
            "What's something honest you've wanted to thank [Friend] for?",
            "Ask [Friend]: what's one thing that has genuinely made you happy recently?",
            "Tell [Friend] what kind of friend they are when things get tough.",
            "Ask [Friend]: what's something you wish people checked in on you about more?"
        ]
    },
    {
        "id": "d06",
        "kind": "classic",
        "level": 3,
        "title": "Deep Reflection",
        "desc": "Emotional growth, grounded vulnerability, and what you want to leave behind or carry forward.",
        "cards": [
            "What trait did you used to dislike about yourself before realizing it helped you?",
            "Where are you being way harsher on yourself than you'd ever let [Friend] be?",
            "What old stress habit are you trying to break right now?",
            "What would your younger self from three years ago think of you tonight?",
            "What have you learned about patience or kindness just from watching [Friend]?",
            "What are you done apologizing for this year?",
            "Forget what anyone else thinks — what does a peaceful life look like to you?",
            "What's one thing you're really grateful to share with [Friend] right now?",
            "Tell the person to your right one strength that makes people around them feel calm.",
            "What positive change have you noticed in [Friend A] or [Friend B] lately?",
            "If you could leave one heavy thought at this table tonight and walk out lighter, what would it be?",
            "What truth about yourself do you want to own proudly after tonight?",
            "What tradition do you hope this group still keeps alive years from now?",
            "Tell [Friend] one reason you're glad you met when you did.",
            "What advice from someone older makes more sense every year?",
            "If someone inherited your best habit as a friend, what would it be?",
            "What memory with [Friend A] or [Friend B] do you hope you're still laughing about at seventy?",
            "What tough time in your past made you kinder to other people?",
            "Ask [Friend]: what's one promise to yourself you want to keep over the next year?",
            "What simple hangout with friends recently became a core memory?",
            "Who showed you, just by how they act, how to make people feel welcome?",
            "Tell [Friend] one genuine thing they bring to friendships that can't be faked.",
            "Forget job titles — how do you want people to feel after hanging out with you?",
            "Who from your past helped you way more than they probably know?",
            "What do you hope this year brings for everyone sitting at this table?",
            "When life gets chaotic, what helps you feel grounded again?",
            "Ask [Friend]: what's a dream of mine you genuinely enjoy rooting for?",
            "What part of who you are are you proudest of building?",
            "What nice thought do you have about people you love, but rarely say out loud?",
            "What future milestone of [Friend]'s are you most excited to celebrate together?",
            "What keeps a friendship strong even when everyone's life changes?",
            "What's one thing about right now you don't want to take for granted?",
            "Tell [Friend] one quality of theirs you hope never changes.",
            "What's one thing about your friendship with [Friend] that feels easy and natural?",
            "Tell [Friend] one thing you'd remind them of if they were having a rough day.",
            "Ask [Friend]: what's one dream or goal you'd love to see come true soon?"
        ]
    },
    {
        "id": "d07",
        "kind": "party",
        "level": null,
        "title": "Hot Takes",
        "desc": "Spirited everyday debates, harmless hills to die on, and unpopular opinions.",
        "cards": [
            "Voice notes over 90 seconds: cute or annoying? Defend your side.",
            "What famous restaurant, snack, or drink is way overhyped?",
            "Splitting the bill evenly when one person ordered way more: polite or unfair?",
            "What silly opinion will you defend even if [Friend] disagrees?",
            "Reclining your seat on a short daytime flight: totally fine or rude?",
            "What modern 'convenience' has actually made life way more annoying?",
            "Morning people vs. night owls: which group brags more about their schedule?",
            "Is 'brutal honesty' actually helpful, or just an excuse to be rude?",
            "Should [Friend] tell you immediately if your new crush gives weird vibes, or wait until asked?",
            "What famous movie, show, or album did everyone love that bored you?",
            "Sneaking out of a party without saying goodbye: smart move or rude?",
            "Between [Friend A] and [Friend B], whose hot takes are more likely to get this whole table arguing?",
            "Big birthday dinners with 14 people at one table: fun or stressful?",
            "Ask [Friend] to defend an opinion about breakfast foods that will divide this room.",
            "Having 47 unread messages on your phone: totally fine or pure stress?",
            "Long voice-to-text messages with zero punctuation: cute or a headache?",
            "Bright ceiling lights on at home after 8 PM: totally fine or illegal?",
            "Between [Friend A] and [Friend B], who has the bolder take on modern dating?",
            "Ordering the exact same dish every time at your favorite spot: smart or boring?",
            "What everyday treat is way overpriced, and what cheap version beats it?",
            "Eating alone at a restaurant without touching your phone: confident or weird?",
            "Ask [Friend]: are surprise drop-ins from close friends sweet or pure panic?",
            "Watching movies or videos at 1.5x speed: smart hack or totally wrong?",
            "Group trips: plan every hour or just wake up and wing it?",
            "Snoozing your alarm four times every morning: cozy or painful?",
            "Saying 'let's catch up soon!' with no date: polite or pointless?",
            "Cold pizza straight from the fridge vs. reheated in a pan — pick a side.",
            "Sharing live location 24/7 with close friends: comforting or way too much?",
            "Ask [Friend] which popular vacation spot they have zero interest in visiting.",
            "Shoes off at the front door: strict rule or optional?",
            "Spoilers two weeks after a show drops: fair game or still too soon?",
            "Three rapid short texts or one clean paragraph — which side is right?",
            "Ask [Friend]: what popular food or drink do you secretly hate?",
            "Ask [Friend]: would you rather live by the beach, in the mountains, or in a big city?",
            "Ask [Friend]: what's one movie or trend you think everyone is pretending to like?",
            "What's one harmless opinion you know [Friend] will never change their mind on?"
        ]
    },
    {
        "id": "d08",
        "kind": "party",
        "level": null,
        "title": "Truth or Dare",
        "desc": "Choose Truth or Dare — spicy, candid, and built for the table.",
        "cards": [
            {
                "id": "d08_1",
                "truth": "What is the pettiest reason you ever lost interest in someone—or muted a friend for a week?",
                "dare": "Let [Friend] see the last three photos in your camera roll—no deleting."
            },
            {
                "id": "d08_2",
                "truth": "What's the boldest text you typed out, stared at, and deleted?",
                "dare": "Let [Friend] read your last sent text out loud in a dramatic movie-trailer voice."
            },
            {
                "id": "d08_3",
                "truth": "Who at this table would talk their way out of trouble fastest—and who would accidentally confess first?",
                "dare": "Hold unbroken eye contact with [Friend] for 20 seconds; first person to laugh loses."
            },
            {
                "id": "d08_4",
                "truth": "What's the weirdest thing you searched online in the past week?",
                "dare": "Open your Notes app and read the 4th note from the top — no explaining."
            },
            {
                "id": "d08_5",
                "truth": "What red flag did you ignore way too long just because you liked them?",
                "dare": "Give a 20-second award speech on why [Friend] is a global icon."
            },
            {
                "id": "d08_6",
                "truth": "Have you ever stalked someone's profile and almost liked a 3-year-old post?",
                "dare": "Show your weekly screen-time average and #1 most-used app right now."
            },
            {
                "id": "d08_7",
                "truth": "Between [Friend A] and [Friend B], whose life advice do you trust more in an emergency—and why?",
                "dare": "Do your best impression of [Friend] walking in 20 minutes late with coffee."
            },
            {
                "id": "d08_8",
                "truth": "What harmless white lie did you use most recently to get out of plans?",
                "dare": "Let [Friend] pick one emoji to text the 5th person in your recent chats—no context."
            },
            {
                "id": "d08_9",
                "truth": "What is something you secretly judge strangers for even though you're slightly guilty of it too?",
                "dare": "Talk like an airline captain making cabin announcements until your next turn."
            },
            {
                "id": "d08_10",
                "truth": "What's the biggest overreaction you kept inside over something tiny?",
                "dare": "Play 10 seconds of your most-replayed song this month and defend it."
            },
            {
                "id": "d08_11",
                "truth": "Which opinion of yours about romance or friendship would spark the biggest debate at this table?",
                "dare": "Keep a poker face while [Friend] has 20 seconds to make you smile—no touching."
            },
            {
                "id": "d08_12",
                "truth": "What compliment secretly boosted your ego for months?",
                "dare": "Let [Friend] write a 6-word slogan for you, then read it aloud like a speech."
            },
            {
                "id": "d08_13",
                "truth": "What's the pettiest lie you've ever told just to sound slightly cooler?",
                "dare": "Let [Friend] read your last three played songs or podcasts out loud."
            },
            {
                "id": "d08_14",
                "truth": "Which contact in your phone has the funniest or weirdest nickname?",
                "dare": "Talk in a calm radio-host voice for your next two turns."
            },
            {
                "id": "d08_15",
                "truth": "What social skill do people think comes easy to you, when it actually takes effort?",
                "dare": "Look [Friend] in the eye and name three specific things they're great at."
            },
            {
                "id": "d08_16",
                "truth": "When did you last pretend to know a movie, band, or reference just to nod along?",
                "dare": "Show the oldest photo currently sitting on your phone's camera roll (no deleting first!)."
            },
            {
                "id": "d08_17",
                "truth": "What small pet peeve can instantly ruin a great café or hangout spot?",
                "dare": "Let [Friend A] and [Friend B] ask you 3 yes/no questions — 2 seconds each."
            },
            {
                "id": "d08_18",
                "truth": "What's the longest you've taken to answer a simple text — and why?",
                "dare": "Sell the object closest to your left hand like a luxury TV ad for 20 seconds."
            },
            {
                "id": "d08_19",
                "truth": "What guilty-pleasure show or creator would you instantly hide if someone walked by?",
                "dare": "Show [Friend] your alarm list and explain why you have that many set."
            },
            {
                "id": "d08_20",
                "truth": "If friends made a bingo card of your habits, what's the obvious center square?",
                "dare": "Say the alphabet backward as far as you can in 15 seconds."
            },
            {
                "id": "d08_21",
                "truth": "What impulsive plan or purchase did you talk yourself out of at the last second?",
                "dare": "Copy [Friend]'s exact sitting pose and posture for one full round."
            },
            {
                "id": "d08_22",
                "truth": "Who here would catch you fastest if you tried to lie?",
                "dare": "Open your weather app and explain every city saved in it."
            },
            {
                "id": "d08_23",
                "truth": "What silly belief from childhood did you hold onto way too long?",
                "dare": "Give a 15-second speech thanking everyone for a totally made-up award."
            },
            {
                "id": "d08_24",
                "truth": "What small detail makes you judge a café, menu, or room in 10 seconds?",
                "dare": "Let [Friend] ban one common word for you for 3 cards — say it and owe a truth."
            },
            {
                "id": "d08_25",
                "truth": "When was the last time you re-read an old message thread just because it made you smile?",
                "dare": "Close your eyes and say 'stop' at exactly 12 seconds while the table times you."
            },
            {
                "id": "d08_26",
                "truth": "Have you ever accidentally liked or followed someone while snooping? What was your cover-up?",
                "dare": "Show the table your latest screenshot (skip anything private and use the next one)."
            },
            {
                "id": "d08_27",
                "truth": "If this table started a business, what job should nobody ever give you?",
                "dare": "Give a serious 15-second weather report predicting the vibe for the rest of tonight."
            },
            {
                "id": "d08_28",
                "truth": "What trend did you swear you'd never try, then quietly got into later?",
                "dare": "Compliment everyone at this table in one breath before 20 seconds run out."
            },
            {
                "id": "d08_29",
                "truth": "Who in your life gets to hear your most unfiltered thoughts?",
                "dare": "Tell two true mini-stories and one lie in 30 seconds — see if [Friend] spots the lie!"
            },
            {
                "id": "d08_30",
                "truth": "What small win do you still feel a little proud of pulling off?",
                "dare": "Read the last normal reminder or to-do item you checked off on your phone."
            },
            {
                "id": "d08_31",
                "truth": "What advice do you give other people brilliantly while struggling to follow it yourself?",
                "dare": "Do a dramatic 15-second movie-trailer intro for the story of how this group met."
            },
            {
                "id": "d08_32",
                "truth": "What's one thing tonight has reminded you that you want more of in your week?",
                "dare": "Let [Friend] pick an emoji and recreate its exact face for a table vote out of 10."
            },
            {
                "id": "d08_33",
                "truth": "Who was your most unexpected crush—someone your close friends would never have guessed?",
                "dare": "Send a voice note to your last text saying only, 'Wait, I just thought of something hilarious,' and don't explain for 10 minutes."
            },
            {
                "id": "d08_34",
                "truth": "What is an instant 'ick' that can kill your attraction to someone in under five seconds?",
                "dare": "Let [Friend] pick a song and lip-sync the chorus straight to them with full eye contact—don't break character."
            },
            {
                "id": "d08_35",
                "truth": "Between [Friend A] and [Friend B], who's more dangerous when they actually try to flirt?",
                "dare": "Let [Friend] write a 5-word dating bio for you and read it aloud like a real pitch."
            },
            {
                "id": "d08_36",
                "truth": "What flirty signal completely flew over your head until months later?",
                "dare": "Compliment [Friend] like you're delivering the big confession in a rom-com."
            },
            {
                "id": "d08_37",
                "truth": "Have you ever stayed up way too late texting someone you knew was bad news? Give the short version.",
                "dare": "Swap phones face-down with [Friend] for two rounds—if one buzzes, the other reads the sender's name aloud."
            },
            {
                "id": "d08_38",
                "truth": "Who is someone you currently have muted, archived, or restricted—and what earned them that spot?",
                "dare": "Read the top 3 recent searches from your Instagram, TikTok, or YouTube out loud—no excuses."
            },
            {
                "id": "d08_39",
                "truth": "What's the pettiest thing you did after a breakup or friendship fallout?",
                "dare": "Let [Friend] peek at your Favorites album — or read the last 3 messages in your top group chat."
            },
            {
                "id": "d08_40",
                "truth": "Between [Friend A] and [Friend B], who would you least want reading your unfiltered Notes app at 2 AM?",
                "dare": "Text a friend not here: 'Be honest, 1 to 10, how chaotic am I?' and read their reply aloud."
            },
            {
                "id": "d08_41",
                "truth": "What quiet test have you used on someone you were dating before trusting them?",
                "dare": "Let [Friend] pick any photo from this year on your phone—you have to give the full backstory."
            },
            {
                "id": "d08_42",
                "truth": "What's the biggest lie you told your parents (or an ex) that they never found out?",
                "dare": "Let [Friend A] and [Friend B] write a harmless 4-word text to your 3rd recent chat (no family/work)."
            },
            {
                "id": "d08_43",
                "truth": "What's a relationship or situationship you stayed in purely because you liked who you were around them?",
                "dare": "Rank the top 3 people here most likely to survive a messy situationship—and defend your #1 and last."
            },
            {
                "id": "d08_44",
                "truth": "Have you ever caught feelings for a friend — or noticed them catch feelings — and acted clueless?",
                "dare": "Answer [Friend]'s spiciest yes/no question right away — wait over 3 seconds and tell the full story."
            },
            {
                "id": "d08_45",
                "truth": "What's the boldest move you've ever made on someone—or the one you still regret not making?",
                "dare": "Name the last person you searched online—first honest answer, no picking a safer one."
            },
            {
                "id": "d08_46",
                "truth": "What's your worst dating or friendship habit that you know you do?",
                "dare": "Let the table ask one fresh truth question — no dodging."
            },
            {
                "id": "d08_47",
                "truth": "What unspoken thought about your love life this year would shock this table most?",
                "dare": "Pick [Friend] and trade one unfiltered confession neither of you has told the rest of the room yet."
            },
            {
                "id": "d08_48",
                "truth": "If everyone here were single and slightly reckless, who would you have the wildest chemistry with?",
                "dare": "Whisper a bold compliment into [Friend]'s ear that you'd never say out loud—nobody else hears it.",
                "adult": true
            },
            {
                "id": "d08_49",
                "truth": "What's the fastest someone has ever turned you on purely through conversation or body language?",
                "dare": "Sit close enough to [Friend] that your knees touch, lock eyes, and hold their hand until the next card is dealt.",
                "adult": true
            },
            {
                "id": "d08_50",
                "truth": "Have you ever hooked up with someone you had to hide from this group? Give the short version.",
                "dare": "Let [Friend] trace one word on your neck or forearm—guess wrong and you owe a bonus truth.",
                "adult": true
            },
            {
                "id": "d08_51",
                "truth": "Between [Friend A] and [Friend B], who's secretly wilder behind closed doors?",
                "dare": "Give [Friend] a slow 15-second shoulder massage while keeping a totally serious face.",
                "adult": true
            },
            {
                "id": "d08_52",
                "truth": "What small move instantly makes you lose your cool around someone you're into?",
                "dare": "Sit on [Friend]'s lap (or share one seat with them) until your next turn.",
                "adult": true
            },
            {
                "id": "d08_53",
                "truth": "What fantasy or bedroom dynamic are you secretly into—or dying to try—that nobody here would guess?",
                "dare": "Run an ice cube (or a cold glass) slowly along [Friend]'s wrist or collarbone for 10 seconds without breaking eye contact.",
                "adult": true
            },
            {
                "id": "d08_54",
                "truth": "Describe your best or most chaotic hookup without naming names.",
                "dare": "Kiss [Friend] wherever they choose (hand, cheek, neck, or lips) for three full seconds.",
                "adult": true
            },
            {
                "id": "d08_55",
                "truth": "What's the riskiest place you've ever hooked up or fooled around where you almost got caught?",
                "dare": "Give [Friend] a 15-second lap dance to whatever track the rest of the table picks right now.",
                "adult": true
            },
            {
                "id": "d08_56",
                "truth": "Have you ever faked it, snuck out by sunrise, or texted an ex at 2 AM? Confess the worst one.",
                "dare": "Take off one item of clothing or accessory (your call how bold) and put it on the table until the round ends.",
                "adult": true
            },
            {
                "id": "d08_57",
                "truth": "One no-strings night with someone you know (not an ex)—who popped into your head first?",
                "dare": "Let [Friend] whisper a bold scenario in your ear—rate it 1 to 10 out loud without telling the room.",
                "adult": true
            },
            {
                "id": "d08_58",
                "truth": "What's the hottest text, voice note, or late-night message you've ever sent or received?",
                "dare": "Leave a lingering kiss on [Friend]'s cheek, jaw, or collarbone—they pick the spot.",
                "adult": true
            },
            {
                "id": "d08_59",
                "truth": "Are you more dominant, submissive, or a switch behind closed doors—and what's a giveaway people miss?",
                "dare": "Close your eyes while [Friend] holds your chin up for 10 seconds and whispers a secret only you hear.",
                "adult": true
            },
            {
                "id": "d08_60",
                "truth": "What's the shortest time between meeting someone and ending up in bed with them?",
                "dare": "Pull [Friend] right against your side (or sit on their lap) and hold eye contact for 20 seconds—first to look away owes a truth.",
                "adult": true
            },
            {
                "id": "d08_61",
                "truth": "What's one thing a partner did in bed that instantly made you think 'oh, I'm in trouble'?",
                "dare": "Show your go-to kiss or seduction move on the back of [Friend]'s hand like you're auditioning for an R-rated film.",
                "adult": true
            },
            {
                "id": "d08_62",
                "truth": "Have you ever had a dream about someone here—or someone off-limits—that made seeing them next day awkward?",
                "dare": "Let [Friend] send one flirty emoji from your phone to someone you both agree is fair game—or take a double dare.",
                "adult": true
            },
            {
                "id": "d08_63",
                "truth": "Between [Friend A] and [Friend B], who's more likely to have a secret wild streak nobody knows about?",
                "dare": "Trace slowly down [Friend]'s arm while telling them, in one low sentence, what makes them attractive.",
                "adult": true
            },
            {
                "id": "d08_64",
                "truth": "Ask someone here one explicit question you've been dying to know—and you both have to answer.",
                "dare": "Play a 5-second game of chicken with [Friend]—lean in face-to-face until someone flinches (or doesn't).",
                "adult": true
            }
        ]
    },
    {
        "id": "d09",
        "kind": "party",
        "level": null,
        "title": "The Mind Reader",
        "desc": "Lock in a secret answer, guess what your friend picked, and face the stakes.",
        "cards": [
            "[Friend] locks in the first app they open after waking up. Can you read their mind?",
            "[Friend] locks in their ultimate comfort meal after a rough day. Guess what they picked!",
            "[Friend] locks in the one city or country they'd fly to tomorrow on a free ticket. Guess it!",
            "[Friend] locks in their #1 pet peeve in public places. Read their mind!",
            "[Friend] locks in their go-to café, bubble tea, or late-night drink order. Nail it!",
            "[Friend] locks in the movie or show they could rewatch forever. Guess it!",
            "[Friend] locks in the house chore they put off the longest. Guess it!",
            "[Friend] locks in their go-to karaoke or car-singalong song. Guess it!",
            "[Friend] locks in one word that sums up their week so far. Read their mind!",
            "[Friend] locks in the superpower or movie world they'd pick first. Guess it!",
            "[Friend] locks in one celebrity they'd invite to this table tonight. Guess who!",
            "[Friend] locks in the purchase under $50 they never regret. Guess it!",
            "[Friend] silently picks their #1 midnight snack craving. Guess it!",
            "[Friend] silently locks in: mountains, beach, or city nights. Guess!",
            "[Friend] locks in the movie or game world they'd survive best in. Guess!",
            "[Friend] locks in their favorite weather or ideal temperature. Closest wins!",
            "[Friend] silently picks the one entertainment app they'd keep if all others disappeared. Guess!",
            "[Friend] silently locks in their first big purchase after winning $50,000. Guess it!",
            "[Friend] silently picks their childhood dream job at age eight. Can the table guess it?",
            "[Friend] silently locks in their biggest green flag in someone new. Guess it!",
            "[Friend] silently picks sweet or savory breakfast — plus their exact go-to order. Guess!",
            "[Friend] silently locks in one chore at home they actually find relaxing. Guess it!",
            "[Friend] silently picks the concert or live event they'd time-travel to see. Table guesses!",
            "[Friend] silently locks in: 20 minutes early or 3 minutes late. Reveal!",
            "[Friend] silently picks their favorite ice-cream or gelato flavor combo. Closest wins!",
            "[Friend] locks in the animal that matches their Monday-morning mood. Guess!",
            "[Friend] silently picks window seat, aisle seat, or front-seat DJ on a long trip. Reveal!",
            "[Friend] locks in one everyday sound they find super satisfying. Guess!",
            "[Friend] locks in who here could best talk them into a last-minute trip. Guess!",
            "[Friend] silently locks in their top comfort drink, hot or iced. Exact order wins bonus points!",
            "[Friend] silently picks a language or instrument they wish they knew. Guess!",
            "[Friend] silently locks in how many unread emails or texts are on their phone right now. Closest wins!"
        ]
    },
    {
        "id": "d10",
        "kind": "party",
        "level": null,
        "title": "Fill-in-the-Blank",
        "desc": "Fast sentence starters that unlock unexpected honesty.",
        "cards": [
            "The fastest way to win me over in five minutes is ______.",
            "People think I'm chill about it, but I'm secretly super picky about ______.",
            "My most predictable habit in group chats is ______.",
            "I feel super rich every single time I ______.",
            "At 1:30 AM my brain loves replaying ______.",
            "If I came with a care tag like clothes, the first rule would say: ______.",
            "The best money I spent in the last six months went toward ______.",
            "One thing [Friend] pulls off effortlessly that I genuinely admire is ______.",
            "I instantly lose patience whenever someone ______.",
            "Lately, I care way less about ______ than I used to.",
            "The quickest way to make [Friend] burst out laughing is ______.",
            "Something I rarely brag about—even though I earned it—is ______.",
            "A compliment I find hard to believe at first is that I'm ______.",
            "A good conversation instantly loses me when someone starts ______.",
            "If my closest friends wrote a warning label for me, it would say 'May suddenly ______.'",
            "If a theme song played every time I walked into a room late, it would be ______.",
            "When I really care about someone, my default way of showing it is ______.",
            "A simple everyday moment that instantly calms me down is ______.",
            "People think I'm calm when I'm actually thinking about ______.",
            "One quality in [Friend] that always makes the table better is ______.",
            "A rule I made for myself recently that genuinely improved my life is ______.",
            "If money didn't matter for six months, I would spend my days ______.",
            "The version of myself I like best shows up whenever I'm ______.",
            "A tiny thing strangers do that makes me instantly like them is ______.",
            "My favorite little habit with close friends is ______.",
            "You know I'm truly comfortable at your place when I ______.",
            "When life gets overwhelming, the first comfort I reach for is ______.",
            "Between [Friend A] and [Friend B], one thing they both make look easy is ______.",
            "A quiet dream I haven't talked much about yet is ______.",
            "I feel most understood when someone remembers that I ______.",
            "Something I'm proud of saying no to lately is ______.",
            "Walking away from tonight, one feeling I'm grateful for is ______.",
            "You know [Friend] is having a great time when they ______.",
            "If [Friend] and I ran a café together, I'd let them handle ______.",
            "One thing [Friend] always recommends that I should actually try is ______.",
            "My favorite thing about hanging out with [Friend] is ______."
        ]
    },
    {
        "id": "d11",
        "kind": "party",
        "level": null,
        "title": "Table Vote",
        "desc": "Point, vote, or lock in secret ballots on who fits the prompt best.",
        "cards": [
            "Who here is most likely to go viral for doing something totally ordinary?",
            "Who would you trust with the music, the schedule, AND the budget on a 5-day trip?",
            "Who gives the best relationship advice—then completely ignores it themselves?",
            "Who is most likely to text '5 mins away!' while still picking an outfit?",
            "Who here would last longest on a reality show just by being charming?",
            "Who is most likely to befriend a stranger in line and learn their whole life story?",
            "Who has the worst poker face when something awkward happens?",
            "Who would you call first at 2:30 AM if your car broke down?",
            "Who is most likely to vanish for two weeks and come back obsessed with a random new hobby?",
            "Who here is secretly the biggest softie under a tough exterior?",
            "Who is most likely to turn a quiet Tuesday dinner into a wild midnight story?",
            "Who here always remembers tiny details everyone else forgot you mentioned?",
            "Who here would accidentally join a weird group just because everyone was polite?",
            "Who here always pulls up old screenshots to win an argument?",
            "Who here would you trust most to house-sit your pets and plants for a month?",
            "Who here turns a 20-minute coffee into a four-hour catch-up?",
            "Who at this table has the highest standards for coffee, food, or lighting?",
            "Who here would stay calm and talk everyone out of a travel disaster?",
            "Who here is most likely to write a famous book about their life one day?",
            "Who here gives the best pep talk right before a big interview or date?",
            "Who here is hardest to shop for because they already buy everything they want?",
            "Who here could last longest without checking their phone on a weekend trip?",
            "Who here notices first when someone's mood shifts even a little?",
            "Who here is most likely to suggest 'just one more spot' when everyone's ready for bed?",
            "Who here would secretly make the best talk-show host?",
            "Who here always finds the best hidden-gem restaurants in any city?",
            "Who here can keep a secret forever without ever slipping?",
            "Who here looks dead serious while thinking about something super random?",
            "Who at this table would organize the cleanest escape plan in a zombie movie?",
            "Who here is quickest to make a newcomer feel like an old friend?",
            "Who here has grown or leveled up the most in the past two years?",
            "Who here always sends the exact meme the group chat needed?"
        ]
    },
    {
        "id": "d12",
        "kind": "party",
        "level": null,
        "title": "30-Second Hot Seat",
        "desc": "Rapid-fire prompts against a 30-second countdown clock.",
        "cards": [
            "Name 5 fun things you'd grab from your room (phone and pets are already safe).",
            "Pitch a silly business idea like you're on TV for the full 30 seconds!",
            "Rapid-fire: name 6 green flags when meeting someone new!",
            "Give a 30-second hype speech on why [Friend] deserves a giant billboard!",
            "Name 5 songs that belong on the opening credits of your life.",
            "Rapid-fire: name 6 tiny things that instantly annoy you!",
            "Defend your weirdest snack combo like a lawyer in court!",
            "Name 5 places where you immediately feel at ease.",
            "Describe your past week like a live sports announcer until time runs out!",
            "Name 5 fun things that cost zero money!",
            "Name 5 skills you'd love to master overnight!",
            "Rapid-fire: name one thing you appreciate about as many people here as you can.",
            "Name 5 movies or shows you'd rate 10/10!",
            "Name 4 little things people do in conversation that instantly draw you in!",
            "Name 5 places that hold great memories for you!",
            "Describe your dream home with 5 must-have details!",
            "Name 4 lessons you learned the hard way that paid off later!",
            "Name 5 foods you could eat every week forever without getting bored!",
            "Sell your favorite hobby to this table in 30 seconds!",
            "Rapid-fire: name 4 qualities that make [Friend] awesome to have in your corner!",
            "Name 5 instant red flags at a restaurant or party that make you want to leave!",
            "Name 4 things on your bucket list for the next three years!",
            "Pack a travel bag with 5 items that show your personality!",
            "Rapid-fire: name 5 songs for the ultimate late-night drive playlist!",
            "Name 4 genuine compliments people never get tired of hearing!",
            "Name 5 sounds or smells that instantly boost your mood!",
            "Give everyone at this table one superpower or hidden talent!",
            "Name 4 good habits you want to stick to next year!",
            "Name 5 fictional characters whose style or home you'd steal!",
            "Name 4 questions you love being asked way more than 'So what do you do?'",
            "In 30 seconds, tell the funniest mini-disaster that became a great story!",
            "Name 5 things about your life now that 15-year-old you would think are cool!",
            "Rapid-fire: name 4 things you'd pack for a surprise weekend trip with [Friend]!",
            "In 30 seconds, guess 5 things that are definitely on [Friend]'s phone or playlist!"
        ]
    }
];

  const WILDCARD_MODAL_SUBS = {
    "d07": "Spirited debates, hills to die on & opinions",
    "d08": "Independent Truth & Dare pools",
    "d09": "Secret lock-in, live guesses & stakes",
    "d10": "Fast sentence starters with ______ blanks",
    "d11": "Point or cast secret ballots on superlatives",
    "d12": "Rapid-fire 30s prompts against the clock"
};

  const FINAL_CARDS = [
    "What's one moment or answer from tonight you'll still think about tomorrow?",
    "Turn to the person on your right and name one great thing they bring to this group.",
    "Which question tonight showed you a new side of someone here?",
    "Give the person on your right a quick wish for what's coming next in their life.",
    "What's something you love about this group that doesn't get said enough?",
    "If tonight were a movie or episode, what would you title it?",
    "What felt lighter tonight just because someone else here understood it too?",
    "Going around the table: what's one good vibe or reminder you're taking home tonight?"
];

  const DIG_DEEPER_POOL = {
    "level1": [
        "What specific detail made you think of that answer first?",
        "Would someone who knew you five years ago say the exact same thing?",
        "When did you first notice that about yourself?",
        "Ask [Friend]: does that match how you come across to them?",
        "Does that side of you show up right away, or only once you trust people?",
        "What's a funny recent example of that?"
    ],
    "level2": [
        "What's the part of that story you almost left out just now?",
        "How did that experience change what you look for in close friends?",
        "Who first made you feel safe enough to see it that way?",
        "If [Friend] had been there, what would they have noticed?",
        "Has your view on that gotten softer over time, or stronger?",
        "What did that teach you about what you actually need from people?"
    ],
    "level3": [
        "What makes saying that out loud hard — and what feels freeing about it?",
        "If your best friend came to you feeling the same way, what would you tell them?",
        "What would change in your week if you stopped fighting that truth?",
        "If you summed up the feeling behind your answer in one word, what is it?",
        "Who else in your life knows how you're feeling right now?",
        "What's one kind thing you can do for yourself this week?"
    ],
    "party": [
        "Hold on — give us the quick 15-second real story behind that answer!",
        "Does anyone here disagree? Give your 10-second counter-argument!",
        "From 1 to 10, how sure are you that you'll still stand by that tomorrow?",
        "Who here would back you up — or argue with you first — on that one?",
        "What was your backup answer that felt too wild to say first?",
        "Flip it back: pick one friend here to answer the same question in one sentence."
    ]
};

  const CARD_DIG_DEEPER = {
    "d01_base_0": "What specific moment finally shattered that first impression for good?",
    "d01_base_1": "Ask the table: does that actually match what they picked up when they first met you?",
    "d01_base_2": "Ask them how close your guess was—and what secret hobby they actually wish they had.",
    "d01_base_3": "Ask whoever got picked: are you secretly thrilled by that reputation or trying to soften it?",
    "d01_base_4": "Where do you think people pick up that assumption—your face, your vibe, or your backstory?",
    "d01_base_5": "Ask them if they even realized they do that when they're in a good mood.",
    "d01_base_6": "Show your lock screen right now if you're brave—does the table back up your theory?",
    "d01_base_7": "Ask whoever got named: what's actually going on inside your head when you look that calm?",
    "d01_base_8": "Tell them if that green flag is still your favorite thing about them today.",
    "d01_base_9": "Ask the person across from you how easy or hard they honestly find you to read.",
    "d01_base_10": "Who would blow their cover first if the two of them had to go undercover together?",
    "d01_base_11": "Which of those two compliments secretly means more to you when you hear it?",
    "d01_base_12": "Ask the table if your listening face is unreadable, overly expressive, or accidentally intense.",
    "d01_base_13": "Ask them for one real-life story from growing up that proves or destroys your guess.",
    "d01_base_14": "Which feels more like the real you — how you text or how you talk in person?",
    "d01_base_15": "Ask the person who lost that vote: what's your honest defense for looking slightly untrustworthy with a laptop?",
    "d01_base_16": "Now look down at everyone else's shoes—whose footwear tells the wildest story tonight?",
    "d01_base_17": "Ask them if they get that guess a lot, or if you just invented a brand-new alternate career for them.",
    "d01_base_18": "When you're actually quiet out of peace, do you feel pressured to fill the silence anyway?",
    "d01_base_19": "Now flip it: what stereotype about your birth order or zodiac sign actually fits you?",
    "d01_base_20": "Ask them what second word they'd add once someone knows you for six months.",
    "d01_base_21": "Bag check: what is the weirdest 'just in case' item you actually have on you right now?",
    "d01_base_22": "Why do you think a passing comment from a stranger hits differently than praise from someone who loves you?",
    "d01_base_23": "Ask whoever got picked: would you genuinely love a surprise party, or quietly panic?",
    "d01_base_24": "Is there a body-language habit you've tried to break and still catch yourself doing?",
    "d01_base_25": "Ask them what they're actually reading, watching, or listening to right now—how close was the vibe?",
    "d01_base_26": "Did you correct them right away, or let them keep believing it for a hilarious minute?",
    "d01_base_27": "Now answer honestly yourself: when head and gut disagree, which one usually wins?",
    "d01_base_28": "Ask them what they've been most excited about lately so the table can spot the tell live.",
    "d01_base_29": "Would you immediately want to be friends with yourself, or would it take a second hangout?",
    "d01_base_30": "Ask whoever got voted: what's your opening line to the host stand to pull that off?",
    "d01_base_31": "Who in your life gets to see that completely unedited side of you the fastest?",
    "d02_base_0": "When was the last time you needed that habit — and did it work?",
    "d02_base_1": "Ask the table if anyone here has caught that exact tell before you announced you were leaving.",
    "d02_base_2": "Give us the 15-second teaser version of that talk right now.",
    "d02_base_3": "Ask them if your texts ever accidentally sound colder—or way more chaotic—than your real voice.",
    "d02_base_4": "Ask the winner: what's one restaurant or food veto you will never apologize for?",
    "d02_base_5": "How long would it take a new roommate to gently bring that habit up?",
    "d02_base_6": "What specific scene or person flashes in your head the very second it hits?",
    "d02_base_7": "Which of those stress reactions actually helps you—and which one just stalls for time?",
    "d02_base_8": "Is it the sense of control you love, or the excuse to tune the world out for twenty minutes?",
    "d02_base_9": "Ask them to deliver that catchphrase right now—does the table cosign it?",
    "d02_base_10": "When did you first upgrade to that small luxury, and could you ever go back?",
    "d02_base_11": "Ask them if they'd actually include that—and what one surprise stop they'd add.",
    "d02_base_12": "Has anyone at this table ever been on the receiving end of that exact exit move?",
    "d02_base_13": "Who is the one person whose name popping up immediately drops your shoulders back down?",
    "d02_base_14": "Ask them if they've ever been secretly running on 5% battery during one of our hangouts.",
    "d02_base_15": "If someone walked in mid-routine, would you laugh it off or pretend it never happened?",
    "d02_base_16": "What is their secret weapon—polite charm, genuine curiosity, or knowing when to nod?",
    "d02_base_17": "How many exclamation marks do you edit out before hitting send on a normal work message?",
    "d02_base_18": "Be honest: which version of that evening actually leaves you feeling more recharged?",
    "d02_base_19": "What finally forces you to do it—running out of clean options, or guests coming over?",
    "d02_base_20": "Tell them if their read is dead-on, or if you've secretly retired that order.",
    "d02_base_21": "How can a close friend tell the difference between your real laugh and your 'covering it up' laugh?",
    "d02_base_22": "How many days a week do you actually pull off that morning win?",
    "d02_base_23": "Does that crisis role feel natural, or did you end up in it because nobody else stepped up?",
    "d02_base_24": "If you opened that tab tonight and actually finished it—or deleted it—which would feel better?",
    "d02_base_25": "Ask whoever got picked to share their cleanest, zero-guilt way of turning down plans.",
    "d02_base_26": "What's your go-to survival move the second you find yourself stuck in that situation?",
    "d02_base_27": "What makes that specific spend feel like an investment in sanity rather than a splurge?",
    "d02_base_28": "What's the unmistakable text clue that someone has officially made your inner circle?",
    "d02_base_29": "Where did that rule even start—and has anyone ever accidentally broken it in front of you?",
    "d02_base_30": "Do you actually enjoy playing that role in a group, or do you just cave first?",
    "d02_base_31": "What made you realize you didn't need to act like that anymore?",
    "d03_base_0": "What did they do—or not do—that made you drop your guard without even noticing?",
    "d03_base_1": "Ask them if they had any idea other people feel that shift when they walk in.",
    "d03_base_2": "Ask whoever got picked: when you spot someone is off, do you check in right away or wait for a quiet moment?",
    "d03_base_3": "Ask them if they actually remember that moment—and why it stuck with you.",
    "d03_base_4": "Has a friend ever given you that kind of scary honesty and ended up being completely right?",
    "d03_base_5": "What makes you trust their late-night advice so much?",
    "d03_base_6": "Which of their two styles of showing care do you personally find yourself needing most lately?",
    "d03_base_7": "What was the hardest part the first time you said no to that?",
    "d03_base_8": "Ask them if they've had a chance to geek out over that topic recently.",
    "d03_base_9": "Do you think the people closest to you recognize that gesture as your love language?",
    "d03_base_10": "Tell them one recent example where you saw that exact quality in action.",
    "d03_base_11": "What would their show be called—and which one would forget to hit record?",
    "d03_base_12": "Which of those three do people give you most often when you really needed a different one?",
    "d03_base_13": "What made that conversation feel so different from being given well-meaning advice?",
    "d03_base_14": "What are you quietly worried people would think—or do—if you admitted it?",
    "d03_base_15": "Ask them how nervous they actually felt on the inside during that moment.",
    "d03_base_16": "Who in your life right now makes it easiest for you to let that emotion out?",
    "d03_base_17": "When someone actually notices and checks in, do you open up or say you're fine?",
    "d03_base_18": "Ask whoever got named: what's your secret to giving honest feedback without putting someone on edge?",
    "d03_base_19": "Try sitting with that exact compliment for five seconds right now without making a joke.",
    "d03_base_20": "Would it help more tonight to talk it through, or just have the table know you're holding it?",
    "d03_base_21": "Now flip it back: share the moment you felt closest to them.",
    "d03_base_22": "Did anyone push back when you said no, and how did you handle it?",
    "d03_base_23": "Why do you think people around you don't realize how much courage that's taking?",
    "d03_base_24": "What's a disagreement you've had with a close friend that actually left you trusting them more?",
    "d03_base_25": "Ask them if strangers also end up telling them their whole life story within twenty minutes.",
    "d03_base_26": "What would you tell your best friend if they were being that hard on themselves?",
    "d03_base_27": "Did you ever tell them how much that moment actually steadied you?",
    "d03_base_28": "Do the people closest to you know that's what lands best, or do you usually keep it to yourself?",
    "d03_base_29": "When did the shame around that chapter finally start turning into pride?",
    "d03_base_30": "What's one small thing you can intentionally do imperfectly this week just to test it?",
    "d03_base_31": "Who is the last friend who nailed a small gesture like that for you?",
    "d04_base_0": "Looking back, how long did it take before you realized that tiny pivot had changed your whole trajectory?",
    "d04_base_1": "Did that experience make you more selective with new friends, or more grateful for the ones who stayed?",
    "d04_base_2": "How would the version of you from five years ago have reacted to that exact same situation?",
    "d04_base_3": "Next time you're having a rough week, what's the simplest text you could send so friends get it right?",
    "d04_base_4": "How long did it sting before you could actually see the protection in it?",
    "d04_base_5": "Have you ever told that person how deeply their example shaped you?",
    "d04_base_6": "What finally cracked your old certainty—a conversation, a mistake, or just living more life?",
    "d04_base_7": "What was the scariest worst-case scenario in your head right before you took the leap?",
    "d04_base_8": "Who had to be brave enough to bring it up first—you or them?",
    "d04_base_9": "Who in your life right now gives you that exact feeling of effortless understanding?",
    "d04_base_10": "Tell them specifically what about the way they handled that change stuck with you.",
    "d04_base_11": "How do you stay open to people after learning that lesson the hard way?",
    "d04_base_12": "What was the very first visible choice you made once that quiet realization clicked?",
    "d04_base_13": "Who around you thought you were crazy at the time—and do they see why now?",
    "d04_base_14": "What's one adult-friendship truth you learned only after going through a quiet drift?",
    "d04_base_15": "Ask them if they ever second-guessed that decision in the middle of it.",
    "d04_base_16": "What's the earliest warning sign that tells you you're about to slip back into that pattern?",
    "d04_base_17": "How did getting humbled there change the way you treat people going through it now?",
    "d04_base_18": "Ask them both if they agree — and where that value shows up in real life.",
    "d04_base_19": "What did you promise yourself the day you realized keeping the peace was costing you yourself?",
    "d04_base_20": "What's actually stopping you from making a tiny 10% version of that change this month?",
    "d04_base_21": "Was breaking that family rule met with quiet relief, confusion, or pushback?",
    "d04_base_22": "Ask them if they had any idea that choice rippled out to someone else.",
    "d04_base_23": "What made it safe enough to admit you'd changed your mind instead of doubling down?",
    "d04_base_24": "What's one small, honest step you'd take if you stopped ignoring that truth?",
    "d04_base_25": "What did paying that price teach you about what you're no longer willing to trade away?",
    "d04_base_26": "What's the clearest sign that a relationship has crossed from healthy loyalty into quiet burnout?",
    "d04_base_27": "Ask them what makes them so sure you're ready for it—even if you don't feel ready yet.",
    "d04_base_28": "If you could skip the pain of that mistake but also lose the wisdom it gave you, would you take the trade?",
    "d04_base_29": "How much mental energy did you get back the day you finally dropped that argument?",
    "d04_base_30": "How did the other person take it—and did it change how you handle tough talks since?",
    "d04_base_31": "What would tonight feel like if you genuinely set that worry down for the next 24 hours?",
    "d05_base_0": "What feels lighter right now just from finally saying it out loud to this room?",
    "d05_base_1": "When you actually need someone to push past 'I'm fine,' how do you wish they'd ask?",
    "d05_base_2": "When that fear shows up at night, what's the one grounding truth that talks you back down?",
    "d05_base_3": "What would happen if you let one trusted person in on the uncertainty instead of carrying it solo?",
    "d05_base_4": "How did letting go on your own terms change the way you handle hurt now?",
    "d05_base_5": "What was missing in that room—depth, being asked the real question, or feeling like yourself?",
    "d05_base_6": "Has someone ever seen that exact part of you and met it with warmth instead of judgment?",
    "d05_base_7": "Ask them what kind of company or check-in would feel best during this season of your life.",
    "d05_base_8": "If you quietly retired that expectation for the next six months, who—besides you—would even notice?",
    "d05_base_9": "Why do you think it's still your instinct to brush that reassurance off when you want it so much?",
    "d05_base_10": "What's the very first honest step of that decision that feels small enough to face this week?",
    "d05_base_11": "Does hearing yourself name it aloud make it feel slightly smaller than it did in your head?",
    "d05_base_12": "Tell the person who gave that answer why it landed so deeply with you.",
    "d05_base_13": "Ask the table if everyone feels that same thread—or if someone sees a different glue holding you together.",
    "d05_base_14": "Give them one real moment where their perspective popped into your head when you needed it.",
    "d05_base_15": "What's one way you can protect that younger part of yourself when adult life gets too serious?",
    "d05_base_16": "What happened in the last five years that changed what matters to you?",
    "d05_base_17": "Ask them if they hope that subtle thing about you never changes.",
    "d05_base_18": "What's one commitment on your calendar right now that pulls you furthest from that pace?",
    "d05_base_19": "Share the quick 15-second version of that moment so everyone gets to smile with you.",
    "d05_base_20": "What's one small way you want to invest back into the friendships that carried you here?",
    "d05_base_21": "What conditions—rest, company, or setting—reliably bring out that unhurried version of you?",
    "d05_base_22": "How can you make a tiny bit more room for a moment like that again next week?",
    "d05_base_23": "Ask them if they even realize how much resilience shows from the outside.",
    "d05_base_24": "What's the honest half-formed thought you already know you'd write down first?",
    "d05_base_25": "Was there an awkward transition where peace briefly felt 'boring' before it felt like relief?",
    "d05_base_26": "Ask them why they find it so easy to give you grace in that exact spot.",
    "d05_base_27": "What's the smallest version of showing up that still feels 100% real to you on a packed week?",
    "d05_base_28": "When did you realize peace mattered more than impressing people?",
    "d05_base_29": "When was the last time you told that person how much their steady mirror means to you?",
    "d05_base_30": "What stopped you from saying it out loud before tonight?",
    "d05_base_31": "Check around the table: does everyone claim that word for their chapter, or add a second one?",
    "d06_base_0": "How did that trait help you back then — and do you still need it now?",
    "d06_base_1": "Say out loud the exact words you'd give them if they were beating themselves up over this.",
    "d06_base_2": "What healthier habit are you trying instead when stress hits?",
    "d06_base_3": "What would that three-years-ago version of you be most relieved to hear worked out?",
    "d06_base_4": "Share one real moment watching them that stuck with you.",
    "d06_base_5": "Who—or what chapter of your life—first made you feel like you had to apologize for that?",
    "d06_base_6": "Which part of that peaceful life do you already have right now?",
    "d06_base_7": "Ask them what part of this shared season they're most grateful for too.",
    "d06_base_8": "Give them one quick example of a time their steadiness made a real difference.",
    "d06_base_9": "Ask them what they had to go through to earn that growth.",
    "d06_base_10": "When you walk out tonight, what's one lighter thought you want to pick up in its place?",
    "d06_base_11": "Who in your life will notice first when you start owning that truth?",
    "d06_base_12": "What's the very next date on the calendar where you can actually lock that tradition in?",
    "d06_base_13": "How different do you think the last year or two would've felt if you hadn't met when you did?",
    "d06_base_14": "Did you roll your eyes at that advice when you were younger, or did it click right away?",
    "d06_base_15": "Who originally modeled that friendship habit for you?",
    "d06_base_16": "What tiny detail from that memory still makes you lose it every single time?",
    "d06_base_17": "How do you recognize that exact pain in other people now before they even say a word?",
    "d06_base_18": "Ask them how the table can actually help hold them gently accountable to that promise.",
    "d06_base_19": "What was it about that ordinary moment that made you think, 'remember this'?",
    "d06_base_20": "What's one small thing you now do automatically for guests or newcomers because of them?",
    "d06_base_21": "Tell them how their friendship has felt different from surface-level connections because of it.",
    "d06_base_22": "How do you want people to describe the way it felt to sit at a table with you?",
    "d06_base_23": "What's stopping you from sending them a two-sentence note sometime this week?",
    "d06_base_24": "Now turn that exact wish onto yourself—what do you hope this year brings you?",
    "d06_base_25": "How fast do you remember to do that when things start getting crazy?",
    "d06_base_26": "Tell them what it feels like knowing someone at this table is genuinely cheering for that dream.",
    "d06_base_27": "What hard season forged that piece of your character?",
    "d06_base_28": "Who sitting here—or waiting for a text—needs to hear that warm truth from you?",
    "d06_base_29": "Ask them how they want to celebrate when that milestone actually lands.",
    "d06_base_30": "What's one intentional habit that keeps your closest friendships alive across busy seasons?",
    "d06_base_31": "Take two quiet seconds to look around the table—what detail from tonight are you freezing in memory?",
    "d07_base_0": "What is your exact hard cutoff in seconds before a voice note should legally become a phone call?",
    "d07_base_1": "Name the underrated spot or snack that deserves all of that hype instead.",
    "d07_base_2": "How big does the price gap need to be before splitting evenly feels unfair?",
    "d07_base_3": "Quick counter-argument: give them 10 seconds to try changing your mind right now.",
    "d07_base_4": "Does your answer change if it's an overnight red-eye flight—or still the exact same rule?",
    "d07_base_5": "If you could delete that 'convenience' from planet Earth tomorrow, what would replace it?",
    "d07_base_6": "Own up: which camp are you in, and what's the most smug sentence you've ever said about it?",
    "d07_base_7": "What's the cleanest test to tell whether someone's honesty comes from care or just ego?",
    "d07_base_8": "If they actually gave you that warning tomorrow, would you thank them or defend the crush first?",
    "d07_base_9": "Did you actually finish it—or bail halfway and never look back?",
    "d07_base_10": "Who here is most likely to slip out of a party without saying goodbye?",
    "d07_base_11": "Ask the winner to drop one spicy 5-second take right now to prove your point.",
    "d07_base_12": "What is the scientifically ideal headcount for a dinner table where everyone can actually talk?",
    "d07_base_13": "Poll the table right now—who is siding with them, and who thinks they've lost their mind?",
    "d07_base_14": "Phone check: how many unread badges are sitting on your screen at this exact second?",
    "d07_base_15": "Read out—or confess—the most chaotic autocorrect disaster you've ever sent by accident.",
    "d07_base_16": "What is your personal lighting vibe at home—cozy warm lamps only, or full surgical brightness?",
    "d07_base_17": "Ask whoever got picked to deliver their single hottest modern-dating opinion right now.",
    "d07_base_18": "When was the last time you gambled on a new menu item and immediately regretted betraying your classic?",
    "d07_base_19": "If you had to convince a skeptic to try that cheap pleasure tomorrow, what's your 10-second pitch?",
    "d07_base_20": "Have you ever actually pulled off a zero-phone solo meal—and how long did you last?",
    "d07_base_21": "How much minimum text notice do you require before someone is legally allowed at your front door?",
    "d07_base_22": "What about podcasts or voice notes at 1.5x speed—same verdict, or totally different rules?",
    "d07_base_23": "Which friend at this table would drive you crazy fastest if you had to travel together for five days?",
    "d07_base_24": "Confess the exact number of alarms you have set on a normal weekday morning.",
    "d07_base_25": "How do you reply when someone says 'let's catch up soon!' with no real plan?",
    "d07_base_26": "Settle the bonus round: does pineapple belong on that pizza, or is that a second debate?",
    "d07_base_27": "Who is the one person you actually would share live location with—and why?",
    "d07_base_28": "Ask them what underrated destination they'd gladly fly to instead.",
    "d07_base_29": "What's your exact face when a guest walks three steps onto your rug in outdoor shoes?",
    "d07_base_30": "What's the worst spoiler someone ever ruined for you before you got to watch?",
    "d07_base_31": "Does your texting style flip completely when you're telling juicy gossip versus making plans?",
    "d08_1": {
        "truth": "Did they ever figure out why you went cold, or did you quietly unmute them like nothing happened?",
        "dare": "Pick whichever of those three photos raised the most eyebrows and give the 10-second unedited backstory."
    },
    "d08_2": {
        "truth": "Looking back now, are you relieved you hit backspace—or do you still wonder what would've happened?",
        "dare": "Give the table the actual zero-drama context behind that text so they can compare it to the trailer."
    },
    "d08_3": {
        "truth": "Ask whoever you called out as the fastest confessor: would you actually fold under light questioning?",
        "dare": "Rematch question: who broke composure first, and what exact thought set you off?"
    },
    "d08_4": {
        "truth": "Was that search sparked by 2 AM overthinking, genuine curiosity, or trying to win an argument?",
        "dare": "Now you're allowed one single sentence of context—does it clear your name or make it worse?"
    },
    "d08_5": {
        "truth": "What was the exact moment the spell finally broke and you saw the red flag in full daylight?",
        "dare": "Ask them to rate that tribute speech from 1 to 10—and keep one compliment from it for real."
    },
    "d08_6": {
        "truth": "Did you close the entire app immediately in panic—or keep scrolling anyway?",
        "dare": "Be honest: which hour of the day does most of that #1 app damage happen?"
    },
    "d08_7": {
        "truth": "Ask the friend you didn't pick: what's your defense for your emergency-advice credentials?",
        "dare": "Ask them how accurate that impression was—and whether they're defending their coffee excuse."
    },
    "d08_8": {
        "truth": "Did the other person totally buy it, or hit you back with a suspicious 'no worries!'?",
        "dare": "Promise the table you'll read their confused reply out loud the second it lands."
    },
    "d08_9": {
        "truth": "When was the last time you caught yourself doing that exact thing and immediately humbled yourself?",
        "dare": "Rate the captain's performance out of 10—would you trust them flying this group anywhere?"
    },
    "d08_10": {
        "truth": "How many people did you accidentally drag into the group-chat panic before it blew over?",
        "dare": "Confess the exact vibe or moment where you always put that song on repeat."
    },
    "d08_11": {
        "truth": "Poll the room right now—who quietly agrees with you, and who is ready to fight you on it?",
        "dare": "Ask the winner what almost broke them—or what strategy officially gets the crown."
    },
    "d08_12": {
        "truth": "Have you ever secretly hoped someone else would say that exact compliment to you again?",
        "dare": "Ask the table: would you actually vote for that campaign slogan?"
    },
    "d08_13": {
        "truth": "Did anyone call your bluff on the spot, or did you get away with it completely?",
        "dare": "Which of those three tracks best captures the exact mood you've been in this week?"
    },
    "d08_14": {
        "truth": "Does that person know what they're saved as—and would they laugh or roast you for it?",
        "dare": "Ask the table what their late-night radio show should be called."
    },
    "d08_15": {
        "truth": "How drained are you afterward when you spend a whole evening running that skill on manual?",
        "dare": "Ask them which of those three specific things hit hardest to hear straight to their face."
    },
    "d08_16": {
        "truth": "Did you quietly Google it the second you got to the bathroom, or just keep bluffing?",
        "dare": "Tell the room who you were back when that photo was taken—and what's changed most since."
    },
    "d08_17": {
        "truth": "Have you ever subtly steered a whole group somewhere else just to avoid that exact pet peeve?",
        "dare": "Pick the single yes/no answer you hesitated on most and give the table the real explanation."
    },
    "d08_18": {
        "truth": "Did you eventually reply with a huge apology paragraph, or just jump straight back in like zero time passed?",
        "dare": "Ask the table: how much would you realistically pay for that object after that commercial?"
    },
    "d08_19": {
        "truth": "How many hours deep into that rabbit hole are you actually—no lowballing?",
        "dare": "Own up: which alarm on that list do you actually wake up to?"
    },
    "d08_20": {
        "truth": "Ask the table to call out two more squares that definitely belong on your bingo card.",
        "dare": "Which exact letter broke your brain—and does anyone else think they can beat your score right now?"
    },
    "d08_21": {
        "truth": "Are you proud of your restraint, or is it still quietly sitting in your cart or drafts?",
        "dare": "Ask them if watching someone mirror their posture just made them weirdly self-conscious."
    },
    "d08_22": {
        "truth": "Ask them what exact tell gives your bluff away within three seconds.",
        "dare": "Pick the single most unexpected city on that list and explain why it's still pinned there."
    },
    "d08_23": {
        "truth": "Who finally broke the news to you—and how hard did they laugh?",
        "dare": "Ask the table what completely ridiculous category that award was actually for."
    },
    "d08_24": {
        "truth": "Has a spot ever failed that 10-second test and still somehow won you over later?",
        "dare": "Everyone stay sharp: keep listening for the banned word over the next three cards!"
    },
    "d08_25": {
        "truth": "Have you ever screenshotted a favorite text just so you wouldn't lose it if you switched phones?",
        "dare": "How many seconds off were you—and does that prove you have elite or terrible internal timing?"
    },
    "d08_26": {
        "truth": "Be honest: did you instantly unlike it, close the app in horror, or pretend it never happened?",
        "dare": "Does that screenshot accurately represent your personality, or is it totally out of context?"
    },
    "d08_27": {
        "truth": "Now flip it: what role in that business should they immediately hand you?",
        "dare": "Ask the table if that vibe forecast feels eerily accurate for tonight."
    },
    "d08_28": {
        "truth": "What finally wore down your resistance—a friend, convenience, or realizing it was actually good?",
        "dare": "Did anyone get a hilariously panicked speed-compliment at second 19?"
    },
    "d08_29": {
        "truth": "What makes it so easy to be completely unfiltered with that person?",
        "dare": "Once the lie is revealed, give the quick backstory for whichever true story sounded fake."
    },
    "d08_30": {
        "truth": "Does anyone else know how proud you still are of that tiny win?",
        "dare": "Be honest: how many days did that reminder sit unchecked before you finally knocked it out?"
    },
    "d08_31": {
        "truth": "Why is it always ten times easier to spot the right move when it's someone else's life?",
        "dare": "Cast it: which actors are playing everyone at this table in the movie version?"
    },
    "d08_32": {
        "truth": "What's one small thing you can lock into your week so tonight's feeling doesn't fade by Wednesday?",
        "dare": "Table judges: drop your final score out of 10 for commitment to the emoji!"
    },
    "d08_33": {
        "truth": "Did anything ever come of it—or did you keep that crush locked safely in the vault?",
        "dare": "When they text back 'WAIT WHAT?!' in two minutes, show the room before you reply."
    },
    "d08_34": {
        "truth": "Has anyone you were genuinely into ever triggered that exact ick—and could they come back from it?",
        "dare": "Ask them how close they came to cracking under that intense eye contact."
    },
    "d08_35": {
        "truth": "Ask whoever got picked: what's your actual go-to flirting move—subtle banter or bold directness?",
        "dare": "Be honest: would that 5-word bio actually get matches, or scare everyone off?"
    },
    "d08_36": {
        "truth": "When it finally clicked months later, did you cringe—or still think about texting them?",
        "dare": "Ask them: if someone delivered that line in real life, would it work on you?"
    },
    "d08_37": {
        "truth": "What kept you hitting reply even while the logical part of your brain was waving red flags?",
        "dare": "Hands off the phones—who is more nervous about whose name might pop up first?"
    },
    "d08_38": {
        "truth": "Are they ever getting unmuted, or is that spot basically permanent?",
        "dare": "Which of those three searches needs an immediate courtroom defense right now?"
    },
    "d08_39": {
        "truth": "Looking back now, was that petty move worth every second—or slightly embarrassing?",
        "dare": "Give the real story behind whichever photo or message just got the biggest reaction."
    },
    "d08_40": {
        "truth": "Ask them: what's the single most unhinged category of note living in your Notes app right now?",
        "dare": "Predict what number they're going to reply with before the text actually comes back!"
    },
    "d08_41": {
        "truth": "How many people have actually passed that quiet test without ever knowing they took it?",
        "dare": "Did you leave anything juicy out of that backstory—or was that genuinely the whole truth?"
    },
    "d08_42": {
        "truth": "If they found out about it tomorrow, would they finally laugh—or still be mad?",
        "dare": "Read their reply out loud when it arrives—zero editing allowed."
    },
    "d08_43": {
        "truth": "What did that version of yourself teach you about what you actually want to feel in real love?",
        "dare": "Ask whoever you ranked dead last: do you accept that roast, or demand a recount?"
    },
    "d08_44": {
        "truth": "Do you ever wonder what would've happened if one of you had finally said it out loud?",
        "dare": "Ask them if they held back—or if that really was their spiciest question."
    },
    "d08_45": {
        "truth": "What's the biggest thing that gave you the nerve—or held you back—in that split second?",
        "dare": "Give the 5-second verdict: pure curiosity, nostalgia, or low-key lingering interest?"
    },
    "d08_46": {
        "truth": "Have you actually caught yourself doing it recently and stopped mid-sentence?",
        "dare": "Ask the table: satisfied with the unfiltered answer, or do they smell a tiny dodge?"
    },
    "d08_47": {
        "truth": "Does saying that unspoken thought out loud feel freeing—or slightly terrifying?",
        "dare": "Ask them which of the two confessions caught the other person more off guard."
    },
    "d08_48": {
        "truth": "Ask the person you named: would that spark be fun chaos or genuinely dangerous?",
        "dare": "Ask them—without repeating a single word—to rate how bold that whisper was from 1 to 10."
    },
    "d08_49": {
        "truth": "Was it the confidence, the voice, or the eye contact that completely caught you off guard?",
        "dare": "Check in: did the tension make either of you break eye contact before the card changed?"
    },
    "d08_50": {
        "truth": "How close did this group actually come to finding out—and who would've noticed first?",
        "dare": "If you guessed right, tell the table the word; if you missed, they pick your bonus truth."
    },
    "d08_51": {
        "truth": "Ask whoever got voted: are you pleading the fifth, or quietly confirming the rumor?",
        "dare": "Ask them for an honest review: genuinely relaxing, or dangerously distracting?"
    },
    "d08_52": {
        "truth": "Does the person you're into usually notice immediately when they've rattled your composure?",
        "dare": "Make sure you're comfortable—who is getting flustered faster while waiting for the next turn?"
    },
    "d08_53": {
        "truth": "Is that something you've already road-tested in real life, or still sitting on the wishlist?",
        "dare": "Ask them who flinched first—and whether the cold or the eye contact hit harder."
    },
    "d08_54": {
        "truth": "Give one tiny extra clue—was it someone from your past, a trip, or a total wild card?",
        "dare": "Ask them if they played it safe with their chosen spot—or picked bold."
    },
    "d08_55": {
        "truth": "Looking back, did the adrenaline make it ten times better—or never again?",
        "dare": "Table vote: did the song choice help them out or set them up?"
    },
    "d08_56": {
        "truth": "Wait—did that 2 AM decision end in instant regret by sunrise, or a repeat performance?",
        "dare": "Did you play it safe with an accessory, or earn real respect from the table?"
    },
    "d08_57": {
        "truth": "Without naming them (unless you want to), do they have any clue they just crossed your mind?",
        "dare": "Ask the table to guess whether that number means you're bluffing—or genuinely intrigued."
    },
    "d08_58": {
        "truth": "Did you save it, replay it way too many times, or immediately jump in a cab?",
        "dare": "Ask them if their pulse just spiked—and if they're leaving the mark on."
    },
    "d08_59": {
        "truth": "Does your bedroom energy match how you carry yourself in everyday life, or flip 180 degrees?",
        "dare": "Without spoiling what they whispered, tell the table in one word how that made you feel."
    },
    "d08_60": {
        "truth": "Was it instant lightning-in-a-bottle chemistry, or pure late-night spontaneity?",
        "dare": "Who cracked first—and did either of you feel the room go completely quiet?"
    },
    "d08_61": {
        "truth": "Did you tell them right then—or let them figure it out from your reaction?",
        "dare": "Ask them for a 1-to-10 casting verdict: did you just land the lead role?"
    },
    "d08_62": {
        "truth": "Did you manage to act completely normal around them the next day, or avoid eye contact?",
        "dare": "If you sent the emoji, keep the table posted when the reply hits!"
    },
    "d08_63": {
        "truth": "Ask whoever got picked: is there actually a chapter in your vault this table has never heard?",
        "dare": "Ask them if hearing that sentence in a low voice hit way differently than a normal compliment."
    },
    "d08_64": {
        "truth": "No dodging: did their answer surprise you, or confirm what you already suspected?",
        "dare": "Table verdict: who blinked first—or did both of you hold your nerve all the way to five?"
    },
    "d09_base_0": "Be honest: how many minutes usually vanish inside that app before your feet hit the floor?",
    "d09_base_1": "What exact memory or craving makes that comfort meal unbeatable on a bad day?",
    "d09_base_2": "What is the very first thing you'd eat or do within two hours of landing there?",
    "d09_base_3": "Give us the last real-life encounter with that pet peeve that nearly pushed you over the edge.",
    "d09_base_4": "How specific is your customization—and do you judge yourself slightly while ordering it?",
    "d09_base_5": "How many times have you honestly rewatched it, and which scene never gets old?",
    "d09_base_6": "What finally breaks the stalemate and forces you to get that chore done?",
    "d09_base_7": "Sing—or dramatically recite—the opening line right now so the table can feel the vibe.",
    "d09_base_8": "Give the table the 15-second headline behind why that exact word sums up your week.",
    "d09_base_9": "What's the very first petty or chaotic thing you'd use that power or world for?",
    "d09_base_10": "What's the first question you'd ask them once appetizers hit the table?",
    "d09_base_11": "Convince the rest of the room in 10 seconds why they should buy one too.",
    "d09_base_12": "Would you drive out at midnight for it, or only if it's already hiding in the kitchen?",
    "d09_base_13": "What's the best trip you've ever taken that nailed that exact vibe?",
    "d09_base_14": "Be realistic: how many days would you actually survive before making a fatal side-character mistake?",
    "d09_base_15": "What's your exact go-to outfit when the weather hits that dream temperature?",
    "d09_base_16": "Check your weekly screen time—does your phone agree that it's actually your #1?",
    "d09_base_17": "Would you tell everyone immediately, or quietly enjoy it and see who notices first?",
    "d09_base_18": "Is there any tiny piece of that 8-year-old dream still alive in what you do—or love—today?",
    "d09_base_19": "Who at this table nails that exact green flag without even trying?",
    "d09_base_20": "What's the one spot that makes that breakfast order better than anywhere else?",
    "d09_base_21": "Do you pair it with a podcast, music, or complete silence to get in the zone?",
    "d09_base_22": "Who from this table are you bringing in the time machine with you for that night?",
    "d09_base_23": "Ask the table: does your real-life arrival track record match the side you just picked?",
    "d09_base_24": "Cone or cup—and do you judge people who only order plain vanilla?",
    "d09_base_25": "Does the table think that animal matches your actual Monday vibe, or did you flatter yourself?",
    "d09_base_26": "What happens when someone else steals your preferred seat—quiet acceptance or subtle negotiation?",
    "d09_base_27": "What is the exact opposite sound that instantly sends shivers down your spine?",
    "d09_base_28": "Ask the person you picked: where are you taking them first if they say yes right now?",
    "d09_base_29": "Would you still order it iced in freezing weather, or hot in summer heat?",
    "d09_base_30": "If you woke up fluent or virtuoso-level tomorrow, what's the first thing you'd do with it?",
    "d09_base_31": "Show the badge count if you dare—does that number give you inner peace or low-grade panic?",
    "d10_base_0": "Who was the last person who accidentally won you over in five minutes flat using that exact move?",
    "d10_base_1": "What happens when someone does it the 'wrong' way right in front of you?",
    "d10_base_2": "Ask the table if they can confirm that exact group-chat signature move.",
    "d10_base_3": "When was the last time you treated yourself to that tiny billionaire feeling?",
    "d10_base_4": "Is it from last week, or a cringey memory from eight years ago that still pays zero rent?",
    "d10_base_5": "What would line two of your care label warn people not to do?",
    "d10_base_6": "What made that purchase punch way above its price tag in real life?",
    "d10_base_7": "Ask them if it actually feels effortless on their end, or secretly takes work.",
    "d10_base_8": "Can you hide your annoyance when it happens, or does your face subtitle it instantly?",
    "d10_base_9": "What finally convinced you to stop giving that thing so much headspace?",
    "d10_base_10": "Test your theory—try to trigger even a small smirk from them right now.",
    "d10_base_11": "Take ten seconds to brag about it properly right now—zero false modesty allowed.",
    "d10_base_12": "Why do you think your brain pushes back hardest on that specific compliment?",
    "d10_base_13": "How long do you stay polite before quietly looking for an escape route?",
    "d10_base_14": "Ask the table if they want to add one more warning to your label.",
    "d10_base_15": "Ask the table: does that track match your entrance energy, or would they cast a funnier one?",
    "d10_base_16": "Have you ever realized someone missed that gesture because their love language was totally different?",
    "d10_base_17": "How recently have you actually given yourself that reset?",
    "d10_base_18": "Does anyone in your life ever see through your poker face when your brain is spinning there?",
    "d10_base_19": "Tell them the last time you noticed them bringing that exact energy.",
    "d10_base_20": "What broke—or went wrong—that finally pushed you to invent that rule?",
    "d10_base_21": "How could you steal even two hours a week for a mini-version of that right now?",
    "d10_base_22": "What's been keeping you from spending more time in that exact headspace lately?",
    "d10_base_23": "When was the last time you caught a total stranger doing that out in the wild?",
    "d10_base_24": "Do you have a friend who instinctively does that ritual with you without ever naming it?",
    "d10_base_25": "Has anyone at this table already witnessed you cross that comfort threshold?",
    "d10_base_26": "Does that comfort actually recharge you, or just buy you a breather until tomorrow?",
    "d10_base_27": "Ask them both which part of it is secretly way harder than it looks.",
    "d10_base_28": "What's one small clue that you're closer to chasing it than you were a year ago?",
    "d10_base_29": "Who is the last person who remembered that detail and totally caught you off guard?",
    "d10_base_30": "How did saying no feel five minutes after the awkwardness wore off?",
    "d10_base_31": "What moment from tonight sparked that feeling most?",
    "d11_base_0": "Winner's rebuttal: what completely mundane thing would you actually go viral for?",
    "d11_base_1": "Ask the winner: which job would they nail most — music, schedule, or budget?",
    "d11_base_2": "Winner's turn: drop one piece of your elite advice that you've personally ignored this year.",
    "d11_base_3": "Ask the winner: when you text '5 mins away,' how many actual minutes does the table know to add?",
    "d11_base_4": "Ask the winner: would you win by being loyal, or by charming everyone?",
    "d11_base_5": "Winner's receipt: what's the wildest life story a total stranger has ever casually told you?",
    "d11_base_6": "Test them: have the winner keep a straight face while someone tells an obvious lie.",
    "d11_base_7": "Ask the winner: are you actually picking up on the first ring at 2:30 AM—or only if they call twice?",
    "d11_base_8": "Ask the winner: what's the most obscure hobby or rabbit hole you've actually vanished into?",
    "d11_base_9": "Ask the winner: what tiny wholesome thing instantly melts your tough exterior?",
    "d11_base_10": "Ask the winner to share the best 'we were only supposed to grab one drink' story they've caused.",
    "d11_base_11": "Ask the winner: is it genuine photographic memory, or do you quietly keep notes in your phone?",
    "d11_base_12": "Winner's defense: what exact snack or vibe would keep you seated for the full 45 minutes?",
    "d11_base_13": "Ask the winner: how fast can you pull up a two-year-old screenshot in a chat?",
    "d11_base_14": "Ask the winner—honestly, would the plants survive the full month, or only the pets?",
    "d11_base_15": "Ask the winner: what's your record for turning a quick coffee into an all-day hangout?",
    "d11_base_16": "Ask the winner to name one café, lighting crime, or food sin that makes them immediately want to leave.",
    "d11_base_17": "Ask the winner: what's the gnarliest travel or logistics mess you've actually talked your way out of?",
    "d11_base_18": "Have the table pitch the title for the winner's future life book right now.",
    "d11_base_19": "Put them on the spot: ask the winner for a 10-second hype speech for whoever sits to their left.",
    "d11_base_20": "Ask the winner: what's one gift someone actually nailed for you against all odds?",
    "d11_base_21": "Now vote out loud: who at this table would cave and hunt for Wi-Fi within the first two hours?",
    "d11_base_22": "Ask the winner: is that radar a superpower, or does it sometimes exhaust you in big rooms?",
    "d11_base_23": "Ask the winner: what's your go-to persuasive line when the whole group is already yawning?",
    "d11_base_24": "Ask the winner who their dream first celebrity—or friend-group—guest on the couch would be.",
    "d11_base_25": "Ask the winner to drop one hidden-gem spot right now that everyone here needs to bookmark.",
    "d11_base_26": "Ask the winner: do you actually forget secrets on purpose so you can never slip, or remember every single one?",
    "d11_base_27": "Ask the winner what completely ridiculous thought has crossed their mind at least once tonight.",
    "d11_base_28": "Ask the winner: who at this table gets assigned lookout duty—and who gets left in charge of snacks?",
    "d11_base_29": "Ask the winner what their go-to move is for pulling a quiet newcomer straight into the conversation.",
    "d11_base_30": "Ask the winner what part of their own glow-up over the last two years they're quietly proudest of.",
    "d11_base_31": "Ask the winner: do you keep a dedicated reaction folder, or hunt for the perfect meme live?",
    "d12_base_0": "Pick the weirdest item you shouted — why does it make the list?",
    "d12_base_1": "Ask the table: who would invest in that idea, and who is out immediately?",
    "d12_base_2": "Out of the green flags you just named, which single one is an absolute non-negotiable for you?",
    "d12_base_3": "Ask them what 4-word headline deserves to go in giant letters at the top of that billboard.",
    "d12_base_4": "If you had to narrow it down to just ONE opening-credits track, which song wins?",
    "d12_base_5": "Which of those annoyances happened to you most recently—and how well did you keep your cool?",
    "d12_base_6": "Quick jury verdict from the table: acquitted as underrated genius, or guilty as charged?",
    "d12_base_7": "Which of those five places have you missed the most lately?",
    "d12_base_8": "What was the undisputed highlight-reel play of your week?",
    "d12_base_9": "Which of those free joys haven't you actually done in way too long?",
    "d12_base_10": "If you could only download ONE of those five skills tonight, which one changes your life fastest?",
    "d12_base_11": "If the buzzer cut you off before someone got named, give them their quick shout-out right now!",
    "d12_base_12": "Which of those classics would you force someone at this table to watch first if they'd never seen it?",
    "d12_base_13": "Who at this table naturally nails at least two of those habits?",
    "d12_base_14": "Pick one of those five places and give us the 10-second memory that put it on the list.",
    "d12_base_15": "Which of those dream-home details would you refuse to compromise on even for half the price?",
    "d12_base_16": "Which of those four hard-earned lessons hurt the most in the moment?",
    "d12_base_17": "If you could only keep ONE of those five foods for the rest of the year, which survives?",
    "d12_base_18": "Show of hands: did that 30-second pitch actually convert anyone at the table?",
    "d12_base_19": "Ask them which of those four qualities meant the most to hear shouted at full speed.",
    "d12_base_20": "Which of those red flags has made you literally turn around at the door in real life?",
    "d12_base_21": "Which of those four bucket-list items is realistic enough to actually book this year?",
    "d12_base_22": "What does that carry-on list accidentally reveal about how chaotic or prepared a traveler you are?",
    "d12_base_23": "Which of those five songs requires the windows all the way down and zero talking?",
    "d12_base_24": "Which of those compliments hits you hardest when someone says it to you unexpectedly?",
    "d12_base_25": "Pick the single weirdest one from your list—when was the last time you noticed it?",
    "d12_base_26": "Ask the table: who feels the most accurately—or hilariously—cast by the superpower they just got?",
    "d12_base_27": "Which of those four habits is the easiest one to start literally tomorrow morning?",
    "d12_base_28": "Out of those five characters, whose style or home would actually suit your real personality best?",
    "d12_base_29": "Now answer your own favorite question from that list in one crisp sentence!",
    "d12_base_30": "How long after that disaster did it actually become funny to you?",
    "d12_base_31": "Which of those five things would shock 15-year-old you the most?",
    "d01_base_32": "Ask [Friend]: do most people get surprised by that same thing?",
    "d01_base_33": "Ask [Friend]: how close was that guess to what you actually do?",
    "d01_base_34": "Ask [Friend]: was that the vibe you were going for when you got dressed?",
    "d01_base_35": "Ask [Friend]: do you take that as a compliment or a roast?",
    "d02_base_32": "Ask [Friend]: how close did they get to your real order?",
    "d02_base_33": "Ask [Friend]: when was the last time that worked for you?",
    "d02_base_34": "Ask [Friend]: what's one stop you'd definitely add to that day?",
    "d02_base_35": "Ask [Friend]: did you even know you do that?",
    "d02_base_36": "Ask [Friend]: is that really your go-to move when a friend is down?",
    "d02_base_37": "Pick a rough week or month right now so it actually happens!",
    "d03_base_32": "Ask [Friend]: do you hear that compliment often, or did it catch you off guard?",
    "d03_base_33": "Ask [Friend]: what detail from that day do you remember best?",
    "d03_base_34": "Ask [Friend]: why do you think people come to you for that?",
    "d03_base_35": "Ask the table: who else has seen [Friend] do that?",
    "d04_base_32": "Follow up: did it feel like a big deal at the time, or only looking back?",
    "d04_base_33": "Ask [Friend]: did you realize how much that helped at the time?",
    "d04_base_34": "Ask [Friend]: does it actually feel that calm on the inside?",
    "d04_base_35": "Tell [Friend] one thing you admire about how they handled it.",
    "d04_base_36": "Ask [Friend]: what's one funny thing you two totally disagree on?",
    "d04_base_37": "Ask [Friend]: do you feel that change in yourself too?",
    "d05_base_32": "Ask [Friend]: what would make that feel like a huge win for you?",
    "d05_base_33": "Ask [Friend]: do you want advice on it, or just someone to listen?",
    "d05_base_34": "Tell [Friend] why that mattered more than they might know.",
    "d05_base_35": "Share one thing from your own week that gave you a similar lift.",
    "d05_base_36": "Ask [Friend]: what helps you most when you're the one having a hard week?",
    "d05_base_37": "Make a mental note — and share your own answer to that question too.",
    "d06_base_32": "Ask [Friend]: has that always been part of who you are?",
    "d06_base_33": "Ask [Friend]: when did you first feel that easy click?",
    "d06_base_34": "Ask [Friend]: does hearing that out loud actually hit home?",
    "d06_base_35": "Tell [Friend] how you'd celebrate with them when it happens.",
    "d07_base_32": "Poll the table — does anyone agree with [Friend], or are they alone?",
    "d07_base_33": "Tell [Friend] if you'd survive living there with them for a week.",
    "d07_base_34": "Give the table 10 seconds to defend it or agree!",
    "d07_base_35": "Ask [Friend]: is there any chance someone here could change your mind?",
    "d10_base_32": "Ask [Friend]: is that accurate, or did they just expose you?",
    "d10_base_33": "Ask [Friend]: what job would you put them in charge of?",
    "d10_base_34": "Ask [Friend] for a 10-second pitch to convince the whole table.",
    "d10_base_35": "Ask [Friend] to flip it back and finish the sentence about you!",
    "d12_base_32": "Ask [Friend]: which one of those 4 items saves the trip?",
    "d12_base_33": "Ask [Friend]: how many out of 5 did they actually get right?"
};

  const MIND_STAKES_MISSED = [
    "Unreadable! {target} gets to ask any friend at the table one unfiltered follow-up question.",
    "Stumped the room! {target} picks one person here to answer this exact prompt out loud.",
    "Mystery intact! {target} earns a one-time pass—or can deal an instant bonus challenge."
];

  window.BEFRIEND_DECKS = {
    LEVEL_INFO,
    DECKS,
    WILDCARD_MODAL_SUBS,
    FINAL_CARDS,
    DIG_DEEPER_POOL,
    CARD_DIG_DEEPER,
    MIND_STAKES_MISSED
  };
})();
