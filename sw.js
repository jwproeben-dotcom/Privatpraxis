self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
  // Never display sensitive information, regardless of received payload.
  event.waitUntil(self.registration.showNotification('Praxis',{
    body:'Eine neue private Terminanfrage ist eingegangen.',
    icon:new URL('icon-192.png',self.registration.scope).href,
    tag:'private-appointment'
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const scope=self.registration.scope;
    for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
      if(client.url.startsWith(scope)&&'focus' in client){await client.focus();return}
    }
    await self.clients.openWindow(scope);
  })());
});
