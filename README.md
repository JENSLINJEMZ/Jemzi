# Jenslin Jemz

Move the pointer across the particle portrait. Scroll or choose **Play tour** to travel over the monitor, around the workstation, through a simulated desktop, and into a skyline of interactive project signs. The binary tunnel lingers before the name and About text appear in sequence. Scroll or use the arrows to visit one tower at a time, alternating left and right. Open a sign to see the project and press Escape to return. Scrolling or pressing Escape interrupts playback.

## Run locally

Use Node.js 24 and npm. Run `npm ci` once and `npm run dev` to start Vite. Run `npm test` for a production build and a browser smoke test with installed Chrome. Run `npm run preview` to check the build. Serve the contents of `dist/` from a static HTTP host.

## Content

The cover uses the GitHub handle as a display name. The About section and contact links use the [public profile README](https://github.com/JENSLINJEMZ/JENSLINJEMZ/blob/main/README.md). The project signs feature [BountyBastion](https://github.com/JENSLINJEMZ/BountyBastion), [Minecraft Server](https://github.com/JENSLINJEMZ/Minecraft-Server), [ORBits](https://github.com/JENSLINJEMZ/Orbix) and [Nebula](https://github.com/JENSLINJEMZ/Nabula). Edit each link, summary and `data-description` in `index.html`. They are a snapshot and do not require a GitHub token.

The signs in `public/logos/` adapt [BountyBastion’s shield](https://github.com/JENSLINJEMZ/BountyBastion/blob/main/docs/bounty-bastion-thumbnail.svg) and [the ORBits dashboard spark](https://github.com/JENSLINJEMZ/Orbix/blob/main/web/index.html). Nebula’s headset is an original design in its app colors. The Minecraft server sign uses the [Minecraft wordmark](https://www.minecraft.net/content/dam/minecraftnet/games/minecraft/logos/Global-Header_MCPrimary-Logo_300x51_no-fixed-dimension.svg) and [site icon](https://www.minecraft.net/etc.clientlibs/minecraftnet/clientlibs/clientlib-site/resources/android-icon-192x192.png) to identify the game.

The homepage opens with Jenslin's Binary Rain portrait (`public/binary-rain.png`), including the particle shoulders. This is also the loading and non-WebGL cover. Scrolling reveals the seated typing pose from `public/front.png`. The collar, fingertips and keys are aligned to this 1254 × 1254 artwork in `figure.js`.

The monitor hides the transition from the opening portrait to the seated figure in `seated.js`. The 1254 × 1254 side reference in `public/jj-hood.png` sets the profile of the heavyweight hood, face opening and mask. It also supplies the collar folds and embroidered sleeve badge. `public/side.png` supplies the underlying knit and glove details. The wire frames, tinted lenses and headphones follow the head as it nods. The collar moves with the shoulders. `studio.js` frames the character and chair as the camera passes the tower. The fingers, shirt digits and mask lights stay still in reduced-motion mode. The character references, skyline and loft window use AI-generated artwork.

The workstation uses a virtual 34-inch ultrawide and a portrait 24-inch display. The glass side of the PC faces the seat. Its round cooler display shows a simulated temperature and never reads device sensors. All desktop activity is drawn locally in `display.js`. No real interception, database access, or network testing takes place. The camera in `studio.js` moves continuously from the portrait to the display. `city.js` projects the HTML links onto the buildings with the same perspective as the WebGL camera. The original project copy and URLs are in `index.html`, with expanded descriptions in `projects.js`.

In Contact, drag the pass down to stretch the strap or sideways to swing it. Release to let it spring back. Reduced motion skips the bounce. Tap the pass or press Enter to find the portfolio QR code and a résumé preview built from the project list. Select the address to open a mail app or press the adjacent button to copy it. If the browser blocks clipboard access, the address is selected for manual copying.

Without WebGL2, the site keeps the canvas desktop and portfolio over the city artwork. Reduced motion uses fixed views between sections unless the visitor explicitly starts the tour.

## Motion reference notes

### Interactive portrait and city revision

| Question | Evidence and result |
| --- | --- |
| How does the [Kinos](https://kinos-grjmw8ky.manus.space/) portrait respond to movement? | Answered for the public desktop hero. In a second Chrome pass at 1024 × 576, the pointer moved from (490, 300) to (645, 315) in five steps. The point cloud followed the sweep and settled again after the pointer stopped. The public rendering code also shows velocity smoothing and a restoring force. The shader here uses a short pointer history with a delayed reverse displacement. Exact numerical equivalence and Kinos touch behavior remain unverified. |
| What changed on the desk? | Both monitor backs use the same Alienware-inspired model. The black 34-inch housing with white feet, white portrait housing, extra curvature and green lighting are custom choices. The glass cabinet draws on the [O11 Vision Compact](https://lian-li.com/product/o11-vision-compact/) and [GeForce RTX 5090](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/). These are artistic models with no claim of physical accuracy. |
| How are the projects presented? | The [DNEG interview on atmospheric cityscapes](https://www.awn.com/vfxworld/double-negative-delivers-joi-blade-runner-2049) informed the haze and isolated highlights. The skyline art, alternating architecture, binary signs and data trails are local. The production browser test checks the desktop side of each sign, mobile centering, project details and repository links. |

### Initial particle and hardware research

| Reference | What the evidence supports |
| --- | --- |
| [Kinos](https://kinos-grjmw8ky.manus.space/) | REA CLI launched a temporary Chrome session, waited and pressed PageDown. Before and after frames show the dotted bust at two scales. The DOM identifies a Three.js r186 canvas. `ev_2358ac7dc30d155976d57bf6675cb7473ff11fb7d1e93853fd92ed2fea9d8b36`. The cursor field and point shader here are original implementations based on the requested behavior. That capture did not measure the reference's mouse physics. |
| [Alienware AW3423DW](https://www.dell.com/en-us/shop/alienware-34-curved-qd-oled-gaming-monitor-aw3423dw/apd/210-bcye/monitors-monitor-accessories) | The Dell product page supplied model specifications. Chrome could not load its gallery in REA `ev_2e4e57f2d894f3c75530b4e45f6c802f6dc85fe7679030aa424a9fcad4b4210f`. A [rear reference photograph](https://computerarenakh.com/image/catalog/001-VINTHEAN/03-MONITOR/04-DELL/monitor-alienware-aw3423dw-galle-%285%29.jpg) showed the white casing, numbered panel, badge, vent and stand `ev_09ee3848ed53f0b9ce1993e7f2936bbf8be91c0780317a1e827201690b1d4ecb`. This model approximates that silhouette and uses lime illumination. |
| [Burp Suite dark theme](https://portswigger.net/blog/how-to-enable-dark-mode-in-burp-suite) | PortSwigger's [public screenshot](https://portswigger.net/cms/images/d3/d1/808b-article-dark-mode.png) shows orange tab accents and a dark two-pane editor `ev_c1316619f2975069dd5f0bd05833317b2c0a2ff22e13c9f36a24a57af6560da8`. The website renders a fictional local scene. |

### Initial layout

REA used temporary headless Chrome sessions on public MotionSites pages. The table distinguishes preview implementation details from observed playback.

| Public reference | Evidence and scope |
| --- | --- |
| [Gallery](https://motionsites.ai/) | The captured DOM contains inline video previews and posters. `ev_f1fa2d47b33e542423da3555fc46bc338b27a869755f72fc090a41003e44df7b` |
| [Gym Flythrough](https://motionsites.ai/design/gym-flythrough) | The public preview source maps eased scroll to film time with separate text intervals. Event coverage was incomplete. `ev_09ed012f9dbbf80bc063cc0f76eb64d3e25c593fe0cad28af49359de8b7d3eb6` |
| Gym Flythrough playback | REA navigated to the preview, waited, pressed PageDown on the iframe and waited again. The captured camera viewpoint advanced and the opening headline disappeared while navigation stayed in place. `ev_27a8992c35f0868d3e1c83e3991a41f4cbf6d8bcb8ee4b0c540657f73019f5b4` |
| [Photo Well](https://motionsites.ai/design/photo-well) | Public preview source shows a Three.js orbit with pointer drift and portrait adjustments. `ev_6819f4768c5f2e61e9cfd381bd2b5f5d0115b5b26110adade29b0727981fc2d9` |
| [Vektor](https://motionsites.ai/design/experiments-gallery) | Public preview source separates interactive graphics and DOM controls. `ev_26fc53b4170770abf6f59416a723c62c4696a7b8ecd95d2a0873b1f3079207e9` |

The portfolio implements its own reversible timeline, camera path and pause intervals. This review covered three relevant public examples. Other templates, subscriber content and server internals were outside the evidence collected.
