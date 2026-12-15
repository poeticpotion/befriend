(function () {
  "use strict";

  // =====================================================================
  // LEVELS & 144 COMPLETE BASE CARDS (12 DECKS x 12 CARDS)
  // =====================================================================
  const LEVEL_INFO = {
    1: { name: "Perception", tag: "LEVEL 1 \u2022 PERCEPTION", desc: "Playful read-the-room observations, initial impressions, and the everyday sparks people notice first." },
    2: { name: "Connection", tag: "LEVEL 2 \u2022 CONNECTION", desc: "Unspoken chemistry, shared turning points, and the moments that actually build trust around this table." },
    3: { name: "Reflection", tag: "LEVEL 3 \u2022 REFLECTION", desc: "After-hours honesty, emotional growth, and what you want to carry forward from tonight." }
  };

  const DECKS = [
    {
      id: "d01", kind: "classic", level: 1, title: "First Impressions",
      desc: "Playful read-the-room observations, initial vibes, and how you come across before people really know you.",
      cards: [
        "What was your very first impression of [Friend], and which part turned out to be completely wrong?",
        "What energy do you think you give off during the first ten minutes of meeting someone new?",
        "Look at [Friend]. If you knew nothing about them, what job or secret hobby would you guess they had?",
        "Between [Friend A] and [Friend B], who looks more intimidating before they start talking?",
        "What is something people almost always assume about you that couldn't be further from the truth?",
        "What subtle detail about [Friend] immediately gives away that they're having a genuinely good day?",
        "If a stranger judged your personality strictly from your lock screen and recent emojis, what would they conclude?",
        "Who at this table gives off the calmest outer energy even when everything is chaotic inside?",
        "What was [Friend]'s most obvious green flag the very first time you hung out?",
        "Do you think you come across as harder to read or easier to read than you actually feel?",
        "Between [Friend A] and [Friend B], who would make a better undercover detective at a dinner party?",
        "What compliment do acquaintances give you that feels very different from what close friends appreciate?"
      ]
    },
    {
      id: "d02", kind: "classic", level: 1, title: "Everyday Sparks",
      desc: "Curious habits, low-stakes quirks, personal taste, and the subtle tells that make you unmistakably you.",
      cards: [
        "What tiny, low-stakes ritual can single-handedly rescue an otherwise chaotic day for you?",
        "What is your dead giveaway tell when your social battery has quietly hit zero?",
        "What oddly specific topic could you give an unprepared 10-minute presentation on right now?",
        "How does your texting personality compare to how you actually sound in person around [Friend]?",
        "Between [Friend A] and [Friend B], who has stronger opinions about where the group eats?",
        "What is a harmless everyday habit of yours that would baffle someone living with you for a week?",
        "What song, scent, or meal instantly transports you back to a very specific chapter of your life?",
        "When you're stressed, do you over-organize, go completely quiet, or start making jokes?",
        "What kind of errand or mundane chore do you secretly find therapeutic?",
        "What do you think [Friend]'s signature catchphrase or most-used reaction would be if they were a character?",
        "What small luxury under twenty dollars makes you feel disproportionately put-together?",
        "If [Friend] curated your weekend itinerary from scratch, what is the best thing they'd include?"
      ]
    },
    {
      id: "d03", kind: "classic", level: 2, title: "Unspoken Chemistry",
      desc: "Relational dynamics, candid appreciation, and the quiet ways friendships click into place.",
      cards: [
        "When did you first realize you didn't have to edit yourself around [Friend]?",
        "What is something [Friend] brings into a room that shifts the whole table's energy for the better?",
        "Between [Friend A] and [Friend B], who notices first when someone in the group is quietly off?",
        "What is a small moment with [Friend] they probably forgot, yet you still remember clearly?",
        "What kind of honesty from a friend feels scary in the moment, even though it makes you trust them ten times more?",
        "If you needed advice at midnight—not comfort, actual clarity—what would you ask [Friend]?",
        "Between [Friend A] and [Friend B], how do their styles of showing care complement each other?",
        "What is a boundary you've gotten much braver about holding over the past year?",
        "What topic brings out the most animated, unfiltered version of [Friend]?",
        "How do you usually show people you care when words feel a little too awkward?",
        "What is one quality in [Friend] you wish they gave themselves far more credit for?",
        "If [Friend A] and [Friend B] co-hosted a podcast or started a side project together, what dynamic would carry it?"
      ]
    },
    {
      id: "d04", kind: "classic", level: 2, title: "Shared Turning Points",
      desc: "Formative stories, pivots, and the moments that changed how you trust or show up for people.",
      cards: [
        "What is a turning point in your life that seemed minor at the time, yet quietly changed everything after?",
        "What experience taught you the difference between friends of convenience and real friends?",
        "When was the last time you surprised yourself with how calmly you handled something hard?",
        "What kind of support do you actually need during a rough week versus what people usually assume you want?",
        "What was a 'no' or a disappointment that ended up protecting you in hindsight?",
        "Who in your life modeled the kind of loyalty or generosity you still try to live up to?",
        "What have you changed your mind about over the last two years that your younger self was certain of?",
        "Tell [Friend] about a risk you're glad you took even though your voice shook at the time.",
        "What hard conversation in your past ended up deepening a relationship instead of breaking it?",
        "When do you feel most genuinely understood without having to over-explain yourself?",
        "Between [Friend A] and [Friend B], who has navigated change in a way you quietly respect?",
        "What lesson about trust took you the longest to learn without letting it make you cynical?"
      ]
    },
    {
      id: "d05", kind: "classic", level: 3, title: "After Hours",
      desc: "Late-night honesty, quiet fears, and the truths we rarely say out loud before midnight.",
      cards: [
        "What have you been carrying on your mind lately that you haven't wanted to burden anyone with?",
        "When you say 'I'm fine, just busy,' what is usually the truer sentence underneath?",
        "What fear about the future visits you most often when the room goes quiet?",
        "Where in your life right now are you pretending to be more certain than you actually feel?",
        "What apology did you never receive that you eventually had to forgive on your own terms?",
        "When was the last time you felt lonely even though you were surrounded by people you like?",
        "What part of yourself do you still hesitate to show until you're 100% sure someone won't judge it?",
        "What is one honest update you want [Friend] to know about how this season of life really feels?",
        "What expectation—from family, career, or yourself—are you exhausted from trying to meet?",
        "What compliment or reassurance do you secretly wish you heard more often, even if you'd brush it off?",
        "What decision have you been postponing because deep down you already know what choosing it requires?",
        "If everyone at this table promised zero judgment, what worry would feel lighter just by naming it aloud?"
      ]
    },
    {
      id: "d06", kind: "classic", level: 3, title: "Deep Reflection",
      desc: "Emotional growth, grounded vulnerability, and what you want to leave behind or carry forward.",
      cards: [
        "What trait in yourself did you once treat as a flaw that you now recognize kept you safe?",
        "Where are you being noticeably harsher on yourself right now than you would ever let [Friend] be on themselves?",
        "What old survival habit are you actively unlearning in this chapter of your life?",
        "How would the version of you from three years ago react to the person sitting in your chair tonight?",
        "What have you learned about grace or patience simply from watching how [Friend] moves through life?",
        "What are you ready to stop apologizing for as this year moves forward?",
        "What does a genuinely rich, peaceful life look like to you right now—stripped of everyone else's scorecard?",
        "What is one thing you're deeply grateful to share with [Friend] in this season?",
        "Tell the person to your right one strength in them that makes people around them feel steadier.",
        "Between [Friend A] and [Friend B], what growth have you noticed in them that deserves to be named out loud?",
        "If you could leave one heavy thought at this table tonight and walk out lighter, what would it be?",
        "What truth about yourself do you want to carry forward after tonight without shrinking it?"
      ]
    },
    {
      id: "d07", kind: "party", level: null, title: "Hot Takes",
      desc: "Spirited everyday debates, harmless hills to die on, and unpopular opinions.",
      cards: [
        "Voice notes over 90 seconds: charming personal podcast or emotional hostage situation? Defend your case.",
        "What wildly beloved restaurant, snack, or drink is coasting purely on hype?",
        "Is splitting the bill evenly when someone ordered way more polite group harmony or quiet robbery?",
        "What harmless everyday hill will you gladly die on even if [Friend] argues the opposite?",
        "Reclining your seat on a short daytime flight: fair game or villain behavior?",
        "What modern 'convenience' has secretly made everyday social life way more annoying?",
        "Morning people vs. night owls: which group is more smug about their schedule?",
        "Is brutal honesty usually a gift, or mostly branding for people who don't want to edit themselves?",
        "Should [Friend] tell you immediately if your new crush gives weird vibes, or wait until asked?",
        "What movie, series, or album does everyone call a masterpiece that left you completely unmoved?",
        "Leaving a party with an Irish goodbye: elite consideration or rude disappearance?",
        "Between [Friend A] and [Friend B], whose hot takes are more likely to get this whole table arguing?"
      ]
    },
    {
      id: "d08", kind: "party", level: null, title: "Truth or Dare",
      desc: "Choose Truth or Dare — spicy, candid, and built for the table.",
      cards: [
        { id: "d08_1", truth: "What is the pettiest reason you ever lost interest in someone—or muted a friend for a week?", dare: "Hand your phone to [Friend] and let them look at the last three photos in your camera roll—no deleting." },
        { id: "d08_2", truth: "What is the boldest message you ever typed out in full, stared at, and deleted before sending?", dare: "Let [Friend] read your most recent sent text message out loud using dramatic movie-trailer gravitas." },
        { id: "d08_3", truth: "Who at this table would talk their way out of trouble fastest—and who would accidentally confess first?", dare: "Hold unbroken eye contact with [Friend] for 20 seconds; first person to laugh loses." },
        { id: "d08_4", truth: "What is your most questionable search query from the past seven days?", dare: "Open your Notes app and read the fourth note from the top verbatim without adding context." },
        { id: "d08_5", truth: "What red flag did you knowingly ignore way too long just because the chemistry was flattering?", dare: "Deliver a 20-second award-show tribute explaining why [Friend] is an international icon." },
        { id: "d08_6", truth: "Have you ever deep-scrolled someone's profile and panicked over almost liking a three-year-old post?", dare: "Reveal your weekly screen-time average and your #1 most-used app to the table right now." },
        { id: "d08_7", truth: "Between [Friend A] and [Friend B], whose dating or life advice would you trust more in an emergency—and why?", dare: "Do an affectionate, spot-on impression of [Friend] walking in twenty minutes late with coffee." },
        { id: "d08_8", truth: "What harmless white lie did you use most recently to get out of plans?", dare: "Let [Friend] choose one single emoji for you to text the 5th person in your recent messages with zero explanation." },
        { id: "d08_9", truth: "What is something you secretly judge strangers for even though you're slightly guilty of it too?", dare: "Speak exclusively like a luxury airline captain making cabin announcements until your next turn." },
        { id: "d08_10", truth: "What was your most dramatic internal overreaction to something that turned out to be nothing?", dare: "Play the first 10 seconds of your most-replayed song this month and defend your taste to the room." },
        { id: "d08_11", truth: "Which opinion of yours about romance or friendship would spark the biggest debate at this table?", dare: "Keep a deadpan poker face while [Friend] has 20 seconds to make you crack a smile—no touching." },
        { id: "d08_12", truth: "What compliment did someone give you that secretly inflated your ego for months?", dare: "Let [Friend] invent a 6-word personal slogan for you, and recite it standing up like a campaign speech." }
      ]
    },
    {
      id: "d09", kind: "party", level: null, title: "The Mind Reader",
      desc: "Lock in a secret answer, guess what your friend picked, and face the stakes.",
      cards: [
        "[Friend] locks in the exact app they open first when waking up. Can you read their mind?",
        "[Friend] locks in their ultimate comfort meal after a chaotic day. Guess what they picked!",
        "[Friend] locks in the one city or country they'd fly to tomorrow on a free ticket. Guess it!",
        "[Friend] locks in their #1 everyday pet peeve in public places. Read their mind!",
        "[Friend] locks in their go-to cafe, bubble tea, or late-night drink order. Nail it!",
        "[Friend] locks in the movie or show they could rewatch endlessly without getting tired. Guess it!",
        "[Friend] locks in the household chore they procrastinate on the longest. Guess it!",
        "[Friend] locks in their go-to karaoke or car-singalong track. Can the table guess it?",
        "[Friend] locks in one single word that describes their current week. Read their mind!",
        "[Friend] locks in the fictional world or superpower they would pick without hesitation. Guess it!",
        "[Friend] locks in the celebrity or icon they'd invite to this exact table tonight. Guess who!",
        "[Friend] locks in the purchase under $50 they never regret spending money on. Guess it!"
      ]
    },
    {
      id: "d10", kind: "party", level: null, title: "Fill-in-the-Blank",
      desc: "Fast sentence starters that unlock unexpected honesty.",
      cards: [
        "The fastest way to win me over in five minutes is ______.",
        "People assume I'm chill about it, yet I'm secretly super particular about ______.",
        "My most predictable habit in group chats is ______.",
        "I feel unreasonably rich every single time I ______.",
        "At 1:30 AM my brain loves replaying ______.",
        "If my personality came with a care label, the first line would say: ______.",
        "The best money I spent in the last six months went toward ______.",
        "One thing [Friend] pulls off effortlessly that I genuinely admire is ______.",
        "I instantly lose patience whenever someone ______.",
        "Right now, the version of myself I'm growing into cares way less about ______.",
        "The quickest way to make [Friend] burst out laughing is ______.",
        "Something I rarely brag about—even though I earned it—is ______."
      ]
    },
    {
      id: "d11", kind: "party", level: null, title: "Table Vote",
      desc: "Point, vote, or lock in secret ballots on who fits the prompt best.",
      cards: [
        "Who at this table is most likely to accidentally go viral for doing something completely ordinary?",
        "Who would you trust with the Aux, the itinerary, AND the group budget on a 5-day trip?",
        "Who gives the wisest relationship advice—and then boldly ignores their own rules?",
        "Who is most likely to text '5 mins away!' while still choosing an outfit?",
        "Who here would last longest on a social-strategy reality show purely on charm?",
        "Who is most likely to befriend a total stranger in line and learn their entire life story?",
        "Who has the least convincing poker face when something sketchy happens across the room?",
        "Who is the very first person you'd call at 2:30 AM if your car broke down in the rain?",
        "Who is most likely to vanish for two weeks and return obsessed with an obscure new hobby?",
        "Who at this table is secretly the biggest softie underneath their composed exterior?",
        "Who is most likely to turn a quiet Tuesday dinner into an unforgettable midnight story?",
        "Who here always remembers the tiny details everyone else forgot you mentioned?"
      ]
    },
    {
      id: "d12", kind: "party", level: null, title: "30-Second Hot Seat",
      desc: "Rapid-fire prompts against a 30-second countdown clock.",
      cards: [
        "Name 5 non-essential items you'd rescue from your room (people, pets, and phone are already safe).",
        "Pitch a ridiculous startup idea with Shark-Tank conviction for the full 30 seconds.",
        "Rapid-fire: name 6 immediate green flags when meeting someone new.",
        "Give an uncut 30-second hype speech on why [Friend] deserves a billboard.",
        "Name 5 songs that belong on the opening credits of your life.",
        "Rapid-fire: list 6 tiny everyday annoyances that instantly test your patience.",
        "Defend your most questionable snack combination or late-night habit like a top trial lawyer.",
        "Name 5 places—neighborhoods, cafes, or cities—where you immediately feel at ease.",
        "Narrate your past seven days like a breathless live sports commentator until the buzzer sounds.",
        "List 5 underrated joys that cost zero dollars.",
        "Name 5 skills or subjects you'd master overnight if you could download them instantly.",
        "Rapid-fire gratitude: name one specific thing you appreciate about as many people here as time allows."
      ]
    }
  ];

  const WILDCARD_MODAL_SUBS = {
    d07: "Spirited debates, hills to die on & opinions",
    d08: "Equal-weight Truth or Dare challenges",
    d09: "Secret lock-in, live guesses & stakes",
    d10: "Fast sentence starters with ______ blanks",
    d11: "Point or cast secret ballots on superlatives",
    d12: "Rapid-fire 30s prompts against the clock"
  };

  const FINAL_CARDS = [
    "Before we close out: what is one moment or answer from tonight you know you'll still be thinking about tomorrow?",
    "Turn to the person to your right and name one quality in them this table is lucky to have.",
    "Which question tonight unlocked a side of someone here you hadn't fully seen before?",
    "Give the person to your right a one-sentence wish for the chapter they're stepping into next.",
    "What is one honest thing you appreciate about this group that doesn't get said out loud nearly enough?",
    "If tonight had a chapter title we wrote on the back of a receipt, what would you call it?",
    "What felt lighter tonight simply because someone else at this table understood it too?",
    "Final takeaway around the circle: name one intention—big or small—you're carrying out of tonight."
  ];

  const DIG_DEEPER_POOL = {
    level1: [
      "What specific detail made you land on that answer first?",
      "Do you think someone who knew you five years ago would give that exact same read?",
      "When did you first notice that pattern about yourself?",
      "Ask [Friend]: does that match how it looks from across the table?",
      "Is that a side of you that comes out naturally, or only once you trust the room?",
      "What's a funny example of that playing out in real life recently?"
    ],
    level2: [
      "What's the part of that story you almost edited out just now?",
      "How did going through that change what you look for in close friends today?",
      "Who was the first person who made you feel safe enough to see it that way?",
      "If [Friend] had been there in that moment, what do you think they would have noticed?",
      "Has your perspective on that softened over time, or grown sharper?",
      "What did that moment teach you about what you actually need versus what you ask for?"
    ],
    level3: [
      "What makes admitting that out loud feel hardest—and what feels relieving about saying it?",
      "If your closest friend came to you carrying that exact feeling, what would you tell them?",
      "What would shift in your everyday life if you stopped fighting that truth?",
      "If you summed up the emotion underneath your answer in a single word, what word is it?",
      "Who else in your life actually knows this chapter of how you're feeling?",
      "What small act of grace can you offer yourself on this before the week ends?"
    ],
    party: [
      "Hold on—give us the 15-second receipt or real-life story behind that answer!",
      "Does anyone at this table strongly disagree? Make your 10-second counter-case.",
      "On a scale of 1 to 10, how confident are you standing by that answer tomorrow morning?",
      "Who at this table would be your partner-in-crime—or your biggest critic—on that one?",
      "What was your runner-up answer that you decided was slightly too chaotic to say first?",
      "Flip it back: pick one friend at the table to answer the exact same prompt in one sentence."
    ]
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
    MIND_STAKES_MISSED
  };
})();
