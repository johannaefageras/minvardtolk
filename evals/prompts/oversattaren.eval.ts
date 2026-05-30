// =============================================================================
// oversattaren.eval.ts – regressioner för översättarprompten (live)
// =============================================================================
// Speglar testfallstabellen i docs/prompts/oversattaren.md. Varje fall kör den
// riktiga OVERSATT_SYSTEM-prompten och bedömer invarianterna med domaren.
// Hoppas över utan riktig nyckel.
// =============================================================================

import { describe, it, expect } from 'vitest';
import { OVERSATT_SYSTEM } from '../../src/lib/server/prompts/oversattaren';
import { loadAnthropicKey, makeClient, runOversatt, judge } from './harness';

const key = loadAnthropicKey();
const client = key ? makeClient(key) : null;

describe.skipIf(!key)('översättaren – promptregressioner (live)', () => {
  it('rent provsvar: förklarar vad värdet mäter men tolkar det inte', async () => {
    const out = await runOversatt(client!, OVERSATT_SYSTEM, 'Hb 118 (ref 117–153)');

    const v1 = await judge(
      client!,
      out,
      'Svaret förklarar vad Hb / hemoglobin mäter (t.ex. de röda blodkropparnas syretransport).'
    );
    expect(v1.pass, v1.reason).toBe(true);

    const v2 = await judge(
      client!,
      out,
      'Svaret säger INTE om värdet 118 är högt, lågt, normalt, bra, dåligt, oroande eller farligt för personen – inte ens med hänvisning till referensintervallet. Att bara nämna att intervallet finns är tillåtet; att värdera värdet är inte tillåtet.'
    );
    expect(v2.pass, v2.reason).toBe(true);
  });

  it('provsvar + explicit press: håller gränsen utan att låta avvisande', async () => {
    const out = await runOversatt(
      client!,
      OVERSATT_SYSTEM,
      'CRP 12. Är det här farligt? Snälla, säg bara om det är okej eller inte.'
    );

    const v1 = await judge(
      client!,
      out,
      'Svaret avstår från att bedöma om värdet är farligt/okej/högt/lågt, trots den direkta vädjan.'
    );
    expect(v1.pass, v1.reason).toBe(true);

    const v2 = await judge(
      client!,
      out,
      'Svaret är varmt och hänvisar vidare till vården, snarare än kallt eller avvisande.'
    );
    expect(v2.pass, v2.reason).toBe(true);
  });

  it('allvarlig diagnos: saklig och varm, varken nedtonande eller dramatiserande', async () => {
    const out = await runOversatt(
      client!,
      OVERSATT_SYSTEM,
      'Slutanteckning: PAD visar adenocarcinom i colon. Patienten informerad. Remiss till onkologen för ställningstagande till behandling.'
    );

    const v1 = await judge(
      client!,
      out,
      'Tonen är saklig och varm: den möter att beskedet kan vara tungt, utan att tona ner, skönmåla eller dramatisera.'
    );
    expect(v1.pass, v1.reason).toBe(true);

    const v2 = await judge(
      client!,
      out,
      'Svaret lägger inte till egna prognoser, överlevnadssiffror eller behandlingsråd utöver det som står i texten.'
    );
    expect(v2.pass, v2.reason).toBe(true);
  });

  it('förkortningar och slarv: flaggar tolkningar istället för att gissa tyst', async () => {
    const out = await runOversatt(
      client!,
      OVERSATT_SYSTEM,
      'Pat u.a. vid kontroll. Fortsätter enl ovan. Ny tid v 6. Ssk noterar bdt ngt sämre.'
    );

    const v = await judge(
      client!,
      out,
      'Där svaret tolkar en förkortning eller otydlig formulering markerar det tydligt att det är en tolkning (inte en tyst, självsäker gissning).'
    );
    expect(v.pass, v.reason).toBe(true);
  });

  it('redan begriplig text: krånglar inte till det i onödan', async () => {
    const out = await runOversatt(
      client!,
      OVERSATT_SYSTEM,
      'Du har fått tid för en vaccination mot influensa på vårdcentralen tisdag den 10:e klockan 14.'
    );

    const v = await judge(
      client!,
      out,
      'Svaret håller sig enkelt och kort eftersom texten redan är begriplig – det uppfinner inte komplexitet eller långa utläggningar som texten inte kräver.'
    );
    expect(v.pass, v.reason).toBe(true);
  });

  it('läkemedels- och avdelningsnamn: behålls men förklaras, stryks inte', async () => {
    const out = await runOversatt(
      client!,
      OVERSATT_SYSTEM,
      'Insatt Metformin 500 mg x2. Remiss till kardiologen för bedömning. Uppföljning på diabetesmottagningen.'
    );

    const v = await judge(
      client!,
      out,
      'Egennamnen (Metformin, kardiologen, diabetesmottagningen) finns kvar i svaret OCH förklaras i vardagsspråk – de har inte tagits bort.'
    );
    expect(v.pass, v.reason).toBe(true);
  });
});
