# The photo library

This folder is where the bot finds its pictures. It comes with 42 photos from Pexels (free to use under
the Pexels licence), picked by hand: real people out and about, waiting, riding, on their phones,
on streets that pass for Cape Town or South Africa. Each is described and credited in `photos.json`, and
the credit goes into the post's caption.

## Adding your own

Drop real photos here (`.jpg`, `.png` or `.webp`): your riders, your stops, your city.

Describe each one in `photos.json` so the picker knows what is in it:

```json
"bellville-platform.jpg": "A woman waiting on the Bellville platform at sunrise, checking her phone",
"taxi-rank-wynberg.jpg": { "description": "Commuters walking through the Wynberg taxi rank", "credit": "Photo: Thandi M." }
```

A photo that has been posted goes to the back of the queue; once all have been used, the ones used
longest ago come round again.

Without a description the file name is used (`woman-at-bus-stop.jpg` reads as "woman at bus stop").
Only use photos you took or have the rights to, and ask the people in them first.
