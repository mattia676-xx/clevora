/* Clevora: comportement du site public */
(function(){
  'use strict';
  var d=document, root=d.documentElement, reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Écran de chargement : seulement à la première visite de la session */
  var loader=d.querySelector('.loader');
  if(loader){
    var seen=false; try{seen=sessionStorage.getItem('clv_seen')==='1';}catch(e){}
    if(seen||reduce){loader.remove();}
    else{
      try{sessionStorage.setItem('clv_seen','1');}catch(e){}
      var hide=function(){loader.classList.add('done');setTimeout(function(){loader.remove();},800);};
      if(d.readyState==='complete') setTimeout(hide,650); else addEventListener('load',function(){setTimeout(hide,450);});
      setTimeout(hide,2600);
    }
  }

  /* Défilement doux */
  var lenis=null;
  if(!reduce && window.Lenis && !root.classList.contains('no-lenis')){
    lenis=new Lenis({duration:1.15,smoothWheel:true});
    (function raf(t){lenis.raf(t);requestAnimationFrame(raf);})(0);
  }

  /* En-tête */
  var hdr=d.querySelector('.hdr'), dark=hdr&&hdr.classList.contains('on-dark'), lastY=0;
  function onScroll(){
    var y=window.scrollY||0;
    if(!hdr) return;
    if(y>40||hdr.classList.contains('pin')){hdr.classList.add('solid');} else {hdr.classList.remove('solid');}
    if(y>lastY&&y>400&&!root.classList.contains('menu-open')) hdr.classList.add('hide'); else hdr.classList.remove('hide');
    lastY=y;
    para(y);
  }
  addEventListener('scroll',onScroll,{passive:true});

  /* Menu mobile */
  var burger=d.querySelector('.burger');
  if(burger) burger.addEventListener('click',function(){
    var open=root.classList.toggle('menu-open');
    burger.setAttribute('aria-expanded',open?'true':'false');
    if(lenis){open?lenis.stop():lenis.start();}
  });

  /* Apparitions */
  var rv=d.querySelectorAll('.rv');
  if('IntersectionObserver' in window && !reduce){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{rootMargin:'0px 0px -8% 0px'});
    rv.forEach(function(el){io.observe(el);});
  } else rv.forEach(function(el){el.classList.add('in');});

  /* Parallaxe légère sur les photos */
  var px=[].slice.call(d.querySelectorAll('[data-par]'));
  function para(){
    if(reduce||!px.length) return;
    var h=innerHeight;
    px.forEach(function(el){
      var r=el.parentElement.getBoundingClientRect();
      if(r.bottom<0||r.top>h) return;
      var p=(r.top+r.height/2-h/2)/h;
      el.style.transform='translate3d(0,'+(p*-40).toFixed(1)+'px,0)';
    });
  }

  /* Vidéo d'ouverture : source selon l'écran, rien si mouvement réduit */
  var v=d.querySelector('.hero-media video');
  if(v){
    if(reduce){v.remove();}
    else{
      var src=innerWidth<800?v.dataset.sm:v.dataset.lg;
      v.src=src; v.muted=true; v.autoplay=true; v.setAttribute('playsinline','');
      var p=v.play(); if(p&&p.catch) p.catch(function(){});
    }
  }

  /* Transitions entre pages */
  d.addEventListener('click',function(e){
    var a=e.target.closest('a');
    if(!a||a.target||e.metaKey||e.ctrlKey||e.shiftKey||reduce) return;
    var href=a.getAttribute('href');
    if(!href||href.charAt(0)==='#'||/^(mailto|tel|https?):/.test(href)||a.hasAttribute('download')) return;
    e.preventDefault(); root.classList.add('leaving');
    setTimeout(function(){location.href=href;},380);
  });
  addEventListener('pageshow',function(){root.classList.remove('leaving');});

  /* Formulaire rapide de l'accueil */
  var q=d.querySelector('form.quick');
  if(q) q.addEventListener('submit',function(e){
    e.preventDefault();
    var t=q.querySelector('[name=type]').value, c=q.querySelector('[name=commune]').value;
    var u=q.getAttribute('action')+'?type='+encodeURIComponent(t)+(c?'&commune='+encodeURIComponent(c):'');
    root.classList.add('leaving'); setTimeout(function(){location.href=u;},reduce?0:380);
  });

  onScroll();
})();

// Preserve keyboard focus when a smooth-scroll handler overrides anchor navigation.
document.addEventListener('click', function (event) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
  var link = event.target.closest && event.target.closest('a.skip[href^="#"], a.skip-link[href^="#"]');
  if (!link || !link.hash) return;
  var target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({preventScroll: true});
}, true);
