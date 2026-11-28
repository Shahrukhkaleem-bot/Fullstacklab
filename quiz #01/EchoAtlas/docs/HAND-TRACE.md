# Hand-derived archive: before program execution

The archive and the expectations in `fixtures/hand-expected.json` were written
before running the composer or transcript on this fixture. These tables were
derived directly from the seven records, not copied from program output.
The playback window is [10,18); declared order is Voice, Sound.

| Key | Revision | Published | Action and complete description |
| --- | ---: | ---: | --- |
| A | 1 | 1 | SHOW Voice [11,13), priority 1, `Bell` |
| A | 2 | 3 | SHOW Sound [15,17), priority 2, `Chime` |
| B | 1 | 1 | SHOW Voice [13,15), priority 1, `Bell` |
| B | 2 | 4 | DROP |
| C | 3 | 2 | SHOW Sound [12,16), priority 1, `Rain` |
| C | 2 | 3 | SHOW Voice [10,18), priority 9, `Old translation` |
| D | 1 | 5 | SHOW Sound [10,18), priority 5, `Later` |

`-` in the tables means Gap. The archive intentionally lists records out of order.

## Cutoff 1

Selected: A revision 1 and B revision 1. C and D have no eligible records.

| Playback | Voice key | Sound key | Guide reading |
| --- | --- | --- | --- |
| [10,11) | - | - | SILENCE |
| [11,13) | A | - | Voice=Bell |
| [13,15) | B | - | Voice=Bell |
| [15,18) | - | - | SILENCE |

Voice's [11,13) and [13,15) remain separate: the visitor must see that A and B
are distinct sources. Sound has one [10,18) gap. The guide compares track name
and caption, so its identical neighbouring readings merge across tick 13:

```text
[10,11) SILENCE
[11,15) Voice=Bell
[15,18) SILENCE
```

## Cutoff 3

Selected: A revision 2, B revision 1, C revision 3. C revision 2 arrived later,
but cannot replace revision 3. A's entire description moves from Voice to Sound.
D is still unpublished. On Sound, A's priority 2 beats C's priority 1 at tick 15.

| Playback | Voice key | Sound key | Guide reading |
| --- | --- | --- | --- |
| [10,12) | - | - | SILENCE |
| [12,13) | - | C | Sound=Rain |
| [13,15) | B | C | Voice=Bell \| Sound=Rain |
| [15,17) | - | A | Sound=Chime |
| [17,18) | - | - | SILENCE |

Per-track normalization gives Voice `Gap [10,13), B [13,15), Gap [15,18)`;
Sound `Gap [10,12), C [12,15), A [15,17), Gap [17,18)`.
The end of hidden C at tick 16 creates no winning-key or guide boundary.

```text
[10,12) SILENCE
[12,13) Sound=Rain
[13,15) Voice=Bell | Sound=Rain
[15,17) Sound=Chime
[17,18) SILENCE
```

## Cutoff 4

B's selected revision 2 is a DROP. Voice is now silent for the entire window.
A and C retain their cutoff-3 descriptions. D remains ineligible.

| Playback | Voice key | Sound key | Guide reading |
| --- | --- | --- | --- |
| [10,12) | - | - | SILENCE |
| [12,15) | - | C | Sound=Rain |
| [15,17) | - | A | Sound=Chime |
| [17,18) | - | - | SILENCE |

Voice normalizes to a single [10,18) gap. Sound's spans are unchanged.

```text
[10,12) SILENCE
[12,15) Sound=Rain
[15,17) Sound=Chime
[17,18) SILENCE
```

Every sheet ends in exactly one newline. Later withdrawals cannot alter the
cutoff-1 sheet, because eligibility is evaluated before revision selection.
