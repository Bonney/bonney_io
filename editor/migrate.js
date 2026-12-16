// The editor moved to new.bonney.cc. This page lets a device that still has
// a draft in the old editor copy it across (as JSON, images as base64 JPEG,
// for the new editor's Import draft), then delete the old copy. It also
// removes the old service worker and its caches.

'use strict';

const $ = (sel) => document.querySelector(sel);

function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open('bonney-editor', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kv');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

async function readDraft() {
    const conn = await openDB();
    try {
        return await new Promise((resolve, reject) => {
            const req = conn.transaction('kv', 'readonly').objectStore('kv').get('draft');
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    } finally {
        conn.close();
    }
}

function deleteDB() {
    return new Promise((resolve) => {
        const req = indexedDB.deleteDatabase('bonney-editor');
        req.onsuccess = req.onerror = req.onblocked = () => resolve();
    });
}

async function removeOldWorker() {
    for (const key of await caches.keys()) if (key.startsWith('bonney-editor')) await caches.delete(key);
    for (const reg of (await navigator.serviceWorker?.getRegistrations()) ?? []) await reg.unregister();
}

const blobToDataURL = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
});

async function exportDraft(draft) {
    const images = {};
    for (const [id, image] of Object.entries(draft.images ?? {})) {
        images[id] = { data: await blobToDataURL(image.blob), width: image.width, height: image.height, alt: image.alt ?? '' };
    }
    return JSON.stringify({
        type: 'bonney-draft', v: 1,
        title: draft.title ?? '', slug: draft.slug ?? '', slugEdited: !!draft.slugEdited,
        body: draft.body ?? '', nextImage: draft.nextImage ?? 1, images,
    });
}

async function start() {
    removeOldWorker().catch(console.error);
    let draft;
    try {
        draft = await readDraft();
    } catch (err) {
        console.error(err);
    }
    const hasContent = draft && ((draft.title ?? '').trim() || (draft.body ?? '').trim() || Object.keys(draft.images ?? {}).length);
    if (!hasContent) {
        await deleteDB();
        $('#status').textContent = 'There’s no draft left here.';
        return;
    }

    $('#draft-title').textContent = draft.title?.trim() || 'Untitled';
    $('#has-draft').hidden = false;
    // Built ahead of time so the copy happens straight from the tap.
    const json = await exportDraft(draft);

    $('#copy-button').addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(json);
            $('#copy-status').textContent = 'Copied.';
        } catch (err) {
            // No clipboard access: show the text to select and copy by hand.
            console.error(err);
            const box = $('#draft-json');
            box.value = json;
            box.hidden = false;
            box.focus();
            box.select();
            $('#copy-status').textContent = 'Couldn’t copy automatically. Select all of the text below and copy it.';
        }
    });

    $('#delete-button').addEventListener('click', async () => {
        if (!confirm('Delete the draft from the old editor on this device? Make sure it’s in the new editor first.')) return;
        await deleteDB();
        $('#has-draft').hidden = true;
        $('#status').textContent = 'Deleted. You can use new.bonney.cc from now on.';
    });
}

start();
