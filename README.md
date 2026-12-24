# LUMEN V5.1 — Graduation Album
Original 3D-style interactive graduation invitation for Nông Quốc Hưng, 09 January 2027.
This revision uses the same perspective-projected Canvas renderer as the approved preview on all browsers. The previous automatic WebGL path had a malformed model rotation matrix, causing the cap and other geometry to be invisible on some browsers. The optional WebGL source is retained with that matrix corrected, but is not automatically loaded; its GPU rendering has not been verified. All four original graduation photos are embedded in the standalone HTML. No changes to the approved layout, photos, dates or invitation functionality.

## Preview or deploy
Node.js 18+, no dependencies. Set ADMIN_PASSWORD to a strong unique password of at least 12 characters, use npm start and open http://localhost:8080. The personalized /moi/<slug> page and RSVP API work with a running Node server. Guest records are stored on the private persistent disk configured with DATA_DIR. Configure HTTPS and access controls before publishing. Invitation URLs are shareable, not authenticated; do not put sensitive guest information in messages.

The standalone HTML can be opened directly in Chrome, Edge or Safari and works without a server for viewing. It is not an online RSVP service; to send real personalized links and collect replies, deploy the server.
