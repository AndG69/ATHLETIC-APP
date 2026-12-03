/*
 * Maranello 2027 — App_HTML
 * File: tests/unit/form-palestra.test.js
 *
 * Test per la view `MaranelloViews.FormPalestra` (Task 8):
 *   - rende il form con le sezioni principali
 *   - permette di aggiungere più righe esercizio
 *   - al submit serializza i gruppi/esercizi nella struttura richiesta
 *   - edit mode pre-carica un record esistente (incluso raggruppamento)
 */

import { describe, it, expect, beforeEach } from "vitest";

function flush() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe("MaranelloViews.FormPalestra — render e submit", () => {
  let mount;

  beforeEach(async () => {
    document.body.innerHTML = "";
    mount = document.createElement("main");
    document.body.appendChild(mount);
    await window.MaranelloStorage.init();
    await window.MaranelloStorage.clear("sessioni_palestra");
  });

  it("mostra il form con la prima riga esercizio di default", () => {
    const render = window.MaranelloViews.FormPalestra;
    render({ query: {} }, mount);
    expect(
      mount.querySelector('[data-testid="form-palestra"]')
    ).not.toBeNull();
    const rows = mount.querySelectorAll(
      '[data-testid="form-palestra-esercizio-row"]'
    );
    expect(rows.length).toBe(1);
    expect(
      mount.querySelector('[data-testid="form-palestra-aggiungi-esercizio"]')
    ).not.toBeNull();
  });

  it("il click su Aggiungi esercizio aggiunge una nuova riga", () => {
    const render = window.MaranelloViews.FormPalestra;
    render({ query: {} }, mount);
    const addBtn = mount.querySelector(
      '[data-testid="form-palestra-aggiungi-esercizio"]'
    );
    addBtn.click();
    addBtn.click();
    const rows = mount.querySelectorAll(
      '[data-testid="form-palestra-esercizio-row"]'
    );
    expect(rows.length).toBe(3);
  });

  it("submit serializza gruppi/esercizi correttamente", async () => {
    const render = window.MaranelloViews.FormPalestra;
    const handle = render({ query: {} }, mount);

    // Prima riga: Pettorali → Chest Press
    const rows = mount.querySelectorAll(
      '[data-testid="form-palestra-esercizio-row"]'
    );
    const r1 = rows[0];
    const gruppoSel1 = r1.querySelector('select[data-field="gruppo"]');
    gruppoSel1.value = "Pettorali";
    gruppoSel1.dispatchEvent(new Event("change", { bubbles: true }));
    const nomeSel1 = r1.querySelector('select[data-field="nome_select"]');
    nomeSel1.value = "Chest Press";
    nomeSel1.dispatchEvent(new Event("change", { bubbles: true }));
    r1.querySelector('input[id$="-serie"]').value = "4";
    r1.querySelector('input[id$="-rip"]').value = "10,10,9,8";
    r1.querySelector('input[id$="-carico"]').value = "40";

    // Aggiungi seconda riga: Addominali → Plank
    mount
      .querySelector('[data-testid="form-palestra-aggiungi-esercizio"]')
      .click();
    const rows2 = mount.querySelectorAll(
      '[data-testid="form-palestra-esercizio-row"]'
    );
    const r2 = rows2[1];
    const gruppoSel2 = r2.querySelector('select[data-field="gruppo"]');
    gruppoSel2.value = "Addominali";
    gruppoSel2.dispatchEvent(new Event("change", { bubbles: true }));
    const nomeSel2 = r2.querySelector('select[data-field="nome_select"]');
    nomeSel2.value = "Plank";
    nomeSel2.dispatchEvent(new Event("change", { bubbles: true }));
    r2.querySelector('input[id$="-serie"]').value = "3";
    r2.querySelector('input[id$="-rip"]').value = "30";
    // Plank: campo tempo visibile, carico opzionale
    r2.querySelector('input[id$="-tempo"]').value = "30";

    mount.querySelector("#form-palestra-data").value = "2026-05-11";
    // La sezione Tapis è stata rimossa dal form.
    expect(mount.querySelector("#form-palestra-tapis-min")).toBeNull();
    expect(mount.querySelector("#form-palestra-tapis-pend")).toBeNull();
    // Anche RPE, dolori e note sono stati rimossi dal form.
    expect(mount.querySelector("#form-palestra-rpe")).toBeNull();
    expect(mount.querySelector("#form-palestra-dolori-sede")).toBeNull();
    expect(mount.querySelector("#form-palestra-note")).toBeNull();

    const form = mount.querySelector('[data-testid="form-palestra"]');
    form.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true })
    );

    await flush();
    await flush();
    await flush();

    const records = await window.MaranelloStorage.query(
      "sessioni_palestra",
      {}
    );
    expect(records.length).toBe(1);
    const rec = records[0];
    expect(rec.gruppi).toEqual([
      {
        gruppo: "Pettorali",
        esercizi: [
          {
            nome: "Chest Press",
            serie: 4,
            ripetizioni: [10, 10, 9, 8],
            carico: 40,
            tempoSecondi: null,
          },
        ],
      },
      {
        gruppo: "Addominali",
        esercizi: [
          { nome: "Plank", serie: 3, ripetizioni: [30, 30, 30], carico: 0, tempoSecondi: 30 },
        ],
      },
    ]);
    expect(rec.tapisMinuti).toBeNull();
    expect(rec.tapisPendenzaMax).toBeNull();
    expect(rec.rpeSeduta).toBeNull();
    expect(rec.dolori).toEqual([]);
    expect(rec.note).toBe("");
    expect(rec.stato).toBe("Completa");
  });

  it("submit senza esercizi validi non persiste e mostra errore", async () => {
    const render = window.MaranelloViews.FormPalestra;
    render({ query: {} }, mount);

    // Rimuoviamo la riga di default → lista vuota.
    mount.querySelector(
      '[data-testid="form-palestra-rimuovi-esercizio"]'
    ).click();
    // RPE non è più nel form: nessun campo da compilare.

    const form = mount.querySelector('[data-testid="form-palestra"]');
    form.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true })
    );
    await flush();

    const feedback = mount.querySelector(
      '[data-testid="form-palestra-feedback"]'
    );
    expect(feedback.getAttribute("data-state")).toBe("error");
    const rows = await window.MaranelloStorage.query(
      "sessioni_palestra",
      {}
    );
    expect(rows.length).toBe(0);
  });

  it("opzione 'Altro…' permette di inserire un nome libero", async () => {
    const render = window.MaranelloViews.FormPalestra;
    render({ query: {} }, mount);

    const row = mount.querySelector(
      '[data-testid="form-palestra-esercizio-row"]'
    );
    const gruppoSel = row.querySelector('select[data-field="gruppo"]');
    gruppoSel.value = "Altro";
    gruppoSel.dispatchEvent(new Event("change", { bubbles: true }));
    const nomeSel = row.querySelector('select[data-field="nome_select"]');
    nomeSel.value = "__altro__";
    nomeSel.dispatchEvent(new Event("change", { bubbles: true }));
    const nomeAltro = row.querySelector(
      'input[data-field="nome_altro"]'
    );
    expect(nomeAltro.hasAttribute("hidden")).toBe(false);
    nomeAltro.value = "Esercizio sperimentale";
    row.querySelector('input[id$="-serie"]').value = "3";
    row.querySelector('input[id$="-rip"]').value = "12";
    row.querySelector('input[id$="-carico"]').value = "15";

    // RPE non è più nel form: nessun campo da compilare.
    const form = mount.querySelector('[data-testid="form-palestra"]');
    form.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true })
    );
    await flush();
    await flush();
    await flush();

    const records = await window.MaranelloStorage.query(
      "sessioni_palestra",
      {}
    );
    expect(records.length).toBe(1);
    expect(records[0].gruppi[0].gruppo).toBe("Altro");
    expect(records[0].gruppi[0].esercizi[0].nome).toBe(
      "Esercizio sperimentale"
    );
  });

  it("edit mode pre-carica gruppi/esercizi dal record", async () => {
    const saved = await window.MaranelloStorage.put(
      "sessioni_palestra",
      {
        data: "2026-05-11T08:00:00.000Z",
        settimanaId: "2026-W19",
        stato: "Completa",
        gruppi: [
          {
            gruppo: "Pettorali",
            esercizi: [
              {
                nome: "Chest Press",
                serie: 4,
                ripetizioni: [10, 10, 9, 8],
                carico: 40,
              },
            ],
          },
          {
            gruppo: "Core",
            esercizi: [
              {
                nome: "Plank",
                serie: 3,
                ripetizioni: [30, 30, 30],
                carico: 0,
              },
            ],
          },
        ],
        rpeSeduta: 6,
        note: "seduta 3x2 test",
      },
      { origine: "utente" }
    );

    const render = window.MaranelloViews.FormPalestra;
    const handle = render({ query: { id: saved.id } }, mount);
    await handle.ready;

    const rows = mount.querySelectorAll(
      '[data-testid="form-palestra-esercizio-row"]'
    );
    // Attesi 2 esercizi dai 2 gruppi + nessuna riga di default aggiunta.
    expect(rows.length).toBe(2);
    const first = rows[0];
    expect(
      first.querySelector('select[data-field="gruppo"]').value
    ).toBe("Pettorali");
    expect(
      first.querySelector('select[data-field="nome_select"]').value
    ).toBe("Chest Press");
    expect(first.querySelector('input[id$="-serie"]').value).toBe("4");
    expect(first.querySelector('input[id$="-rip"]').value).toBe("10,10,9,8");
    expect(first.querySelector('input[id$="-carico"]').value).toBe("40");

    // RPE e note non sono più mostrati...
    expect(mount.querySelector("#form-palestra-rpe")).toBeNull();
    expect(mount.querySelector("#form-palestra-note")).toBeNull();

    // ...ma una modifica non deve cancellarli dalla sessione vecchia.
    mount
      .querySelector('[data-testid="form-palestra"]')
      .dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    await flush();
    await flush();
    await flush();
    const dopo = await window.MaranelloStorage.get("sessioni_palestra", saved.id);
    expect(dopo.rpeSeduta).toBe(6);
    expect(dopo.note).toBe("seduta 3x2 test");
  });
});
