"""Published song lyrics from the band article.

Source: https://vk.com/@derfmusic-teksty-pesen-derf
The wording is stored as published. Live songs without a published
text are omitted so their catalogue lyrics stay empty.
"""

PUBLISHED_SONG_LYRICS = {
    'vampir': """Чтобы не сбиться с пути,
Я не мечусь, я верю в судьбу;
Вместе с тобой, в алчной тени,
Я выпиваю кровь твою.

В бездне веков молот и крест
Кровью залили луга;
Хлеб и вино волей небес
Сотворили меня.

Chorus:
И, пройдя по костям серых идей,
В крови я кую стихи свои,
Я спаситель врагов, святой злодей
Я вампир.

В стекле твоих глаз и в венах моих,
В клыках поцелуя и в вечном огне
Сладость греха и горечь любви,
Вера веков и кровь палачей,

Вечность в крови, восход красоты,
Полный бокал смерти вина,
Слава ночей и сила земли -
Весь этот мир между нами двумя.

Chorus:
Я иду по костям серых идей,
В крови я кую стихи свои,
Я спаситель врагов, святой злодей
Я – вампир.""",
    'das-licht': """Hier kommt das Licht,
So hell, wie niemals.
Ich kenne dich,
Doch du gehst nie raus, weil
Finsternis
Deine Seele frisst, und
Weil du dieses Licht nie sehen willst.
Dunkelheit und
Deine Einsamkeit
Drängt jedes Licht vorbei.

Chorus:
Siehst du das Licht?
Ich sehe nichts, nein!
Bist du dann blind?
Nein, sehe ich Finsternis.
Siehst du mich?
Ich kenne dein Gesicht
Fühlst du mich?
Ich fühle nichts zu dich

Scheint das Licht noch für dich, tut es weh?
Schneidet es dir Augen bis zum Gehirn?
Wieviel Schmerzen willst du für dich mehr?
Warum versteckst du dich vor dir?

Chorus:
Siehst du das Licht?
Ich sehe nichts, nein!
Bist du dann blind?
Nein, sehe ich Finsternis.
Siehst du mich?
Ich kenne dein Gesicht
Fühlst du mich?
Ich fühle nichts zu dich""",
    'existential-misery': """Fine on the surface but washed-out inside.
Wasted, exhausted and hollow-eyed.
Delusion, confusion behind the façade,
Cavernous emptiness inside the heart.

Can’t find a cause for the ghost injury,
An existential misery.

Chorus 1:
Have you felt you’re out of place?
Have you felt you’re stranded?
All you do just makes no sense,
There’s no way to amend it.

Chorus 2:
Have you felt the way is wrong,
You are going nowhere?
Have you felt you don’t belong
To the places out there?

Weird things will happen, hard to explain
The metamorphosis inside the brain.
What should be an out-of-this-world episode
Feels like a rough and a lonely road.""",
    'hideout': """So many dangers around you...
What if something goes wrong?
What if they are so strong?
You are so worried about you —
What if we are outlaws?
What if they will take us all?

Chorus:
Hideout,
There, beneath the ground
You will be never found
In your hideout.
Hideout,
There, beneath the ground
You will be never found
In your high doubts.

You feel so lonely
As you never could before
Feel your safety, close the doors
And you never-never suffer more!
Stay alone always on your own
And you never die
As you hide!

Chorus:
Hideout,
There, beneath the ground
You will be never found
In your hideout.
Hideout,
There, beneath the ground
You will be never found
In your high doubts.

What if something goes wrong?
What if they are so strong?
What if we are outlaws?
What if they will take us all?

Chorus:
Hideout,
There, beneath the ground
You will be never found
In your hideout.
High doubts,
There, beneath the ground
You will be never found
In your high doubts.""",
    'memory': """I
I see the dream
In your eyes
I know that you feel
You feel me inside
You never will
Never will see me, hear me, or find me

Chorus:
Never
Never
Never again
Never
Never with me
Never
Never
You will be free
From your
Memory

Don't
Regret
You never forget
Sorrow that digs your past and makes you mad
Far away from me
You will always hear me
And you never
Find a way to get
Rid of that

Chorus (x2):
Never
Never
Never again
Never
Never with me
Never
Never
You will be free
From your
Memory""",
    'overn-over': """Stay alone
Over and over
You say you know
No way! No way!

Chorus:
Forever and ever alone
Everyone dies on his own
Over and over, over and over
Everyone dies on his own!

On my own
Over and over
I take upon
All things always
I have no hope,
Over and over,
You left, you're gone
Remoreseless, pointless,

Chorus (x2):
Forever and ever alone
Everyone dies on his own
Over and over, over and over
Everyone dies on his own!""",
    'save-your-life': """Stop these dreams and keep your lies away from me
I can not believe you anymore
You will betray me
Save your
Precious happiness

Chorus:
Say your lies or tell the truth, I feel the same
Everyday, every night you will betray
Turn the knife, save your life
Are you happy now? Are you glad now?
I appreciate your crime!

Dig the ground to keep your past away from here,
But it's hard to wash it from your blood...
Past always stays here,
Spoils your
Precious happiness

Chorus:
Say your lies or tell the truth, I feel the same
Everyday, every night you will betray
Turn the knife, save your life
Are you happy now? Are you glad now?
I appreciHATE your crime!

Treat your pain with Prozac, cut your veins with knife,
Wine and pills are waiting on your bath.
Now you will pay me,
Obey my
Shadow in your memory.

Chorus:
Say your lies or tell the truth, I feel the same
Everyday, every night you will betray
Turn the knife, save your life
Are you happy now? Are you glad now?
I appreciate your crime!

Turn the knife
And save you life
Save your precious happiness
Wretchedness and loneliness""",
    'schmerz': """Ich, ich bin verliebt, alter Narr, ich liebe sie,
Versuche die Übereste der Liebe von den Scherben zu sammeln, doch nie!
Ich kann das Offentsichtliche nicht seh'n, und keine Niederlage doch geb'n,
Es ist vor vielen Jahren tot, seit sie eine andere liebt,
Und ich, ich bir nur ein unangenehmes Hindernis

Chorus (x2):
Unerträglicher wilder Schmerz,
Hier hilft niemand und nichts.
Es tut so weh und ich verbrenne mein Herz,
Aber sie sieht mich einfach nicht.

Cette autre elle est depuis douze aans
Ausi un obstacle genant
Entre beaucoup d'elles et d'ils
Mais maintenant et pour les annees a venir
Elle a un autre bonheur nouveau
Qui est aussi une assurance une protection
Contre toutes les sortes des obstacles
Telles queue moi

Chorus:
Unerträglicher wilder Schmerz,
Hier hilft niemand und nichts.
Es tut so weh und ich verbrenne mein Herz,
Aber sie sieht mich einfach nicht.
Unendurable wild pain
No one and nothing helps here
It hurts so hard, and I am burning my heart,
But she simply does not see me

Chorus:
Нестерпимая дикая боль
Здесь не поможет никто и ничто
Это так тяжело, сжигаю сердце моё,
Но она меня не вдит и всё
Douleur sauvage insupportable
Personne ni rien ici n'aidera
Ça fait tant mal, et je fais brûler mon coeur
Mais elle ne me voit tout simplement pas""",
    'time-of-requital': """Is it honest to sing with rifle drum?
Or to love Love, when Love loves cashman soul?
Or to make a new dress of anyone?
Or to divide your bride as profit
When your marriage is made of it
All?

Or with the faint and paltry grumbling
Break the dreams of a rat and bachelor,
Or to taste with swinish crumbling
The heart of the queen drunk away by villain?

Or of the picked so hastily roses,
Thrown at once by the blind impostors,
Build the bloody nests of black kites,
Arraying the roosters into peacocks?

Chorus:
Time of Requital,
Yes, it's Time of Requital,
Taste the fire of your rifle -
In this Time of Requital!

Force is ready to swallow up the freedom,
And the Beauty is spoiled with the poison of Truth,
Thorns of rose that has fallen shotted
Are the eyes of the wounded blossom,
Eyes of time of requital!!!

Chorus:
Time of Requital,
Yes, it's Time of Requital,
Taste the fire of your rifle -
In this Time of Requital!

Hear for ever silent 'Guilty!',
Scorch your gut with Sun you've stolen,
Entertain your guest with the yields of
Your own father's blood!

Jesus! You're aware of how it
Is to be a Judas, Pilate,
But You'll never, never close the
Eyes of Time of Requital!

Chorus:
Time of Requital,
Yes, it's Time of Requital,
Taste the fire of your rifle -
In this Time of Requital!""",
    'vollstandig': """Ich führe dich wie der Rattenfänger,
Die Pfeife macht die Melodie,
Du bist bereit für die Selbstverbrennung,
Du bist aufgeregt wie nie!

Chorus:
Du glaubst mich vollständig,
Ich fühle deine Treue!
So spannend ist für dich
Verlassen dich auf mich!

Ich bin dein Meister, ich führe dich genau
Wie der Pfeifer führt seinen Ratten;
Du hast die Freiheit, du glaubst mich gern und ganz,
Du bist bereit für die Selbstverbrennung.
Ich halte dich mit beiden Händen,
Rund um die Uhr bist du mit mir,
Wenn du es nicht willst, muss dann ich dich bänden,
Zieh ich dich zurück zu mir!

Chorus:
Du glaubst mich vollständig,
Ich fühle deine Treue!
So spannend ist für dich
Verlassen dich auf mich!

Lass uns uns verbrennen gehen!
Lass uns uns verbrennen gehen!
Lass uns uns verbrennen gehen!
Lass uns uns verbrennen...
Co-Abhängigkeit und Missbrauch...
Co-Abhängigkeit und Missbrauch...
Co-Abhängigkeit und Missbrauch!..
Co-Abhängigkeit und Missbrauch!!!

Chorus:
Du glaubst mich vollständig,
Ich fühle deine Treue!
So spannend ist für dich
Verlassen dich auf mich!

Co-Abhängigkeit und Missbrauch…
Co-Abhängigkeit und Missbrauch…
Co-Abhängigkeit und Missbrauch…
Co-Abhängigkeit und Missbrauch…
Co-Abhängigkeit und Missbrauch…
Lass uns uns verbrennen!!!""",
    'you': """The Sun
So cold
You sing a song
You sing alone
No one wants to hear
And you interfere
You…

The tomb
So cold
And the flowers grey
They burst in clay
No one wants to listen
No one knows you’re missing
You… You, hey, you!

Chorus:
You, hey, you,
You never never do
What is wrong for you
You never never cry
You never never smile
You never never open up you heart to anyone
Oh you

The moon
So dark
The stars don’t shine
You pass by the door
You’re on your way to ‘never’
Leave them all for ever,
Never more it’s you!

Chorus:
You, hey, you,
You never never do
What is wrong for you
You never never cry
You never never smile
You never never open up you heart to anyone
Oh you

Chorus:
You, hey, you,
You never never do
What is wrong for you
You never never cry
You never never smile
You never never open up you heart to anyone
Oh you""",
}
