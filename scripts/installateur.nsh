; Ajouts à l'installateur (electron-builder › nsis.include) : une installation qui ne bloque jamais l'élève.

; 1) Labo Élève (ou Labo Prof) encore ouvert : on le ferme sans poser de question.
;    Les travaux sont enregistrés automatiquement ; l'application redémarre à la fin de l'installation.
!macro customCheckAppRunning
  DetailPrint "Fermeture de ${PRODUCT_NAME} s'il est ouvert…"
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /T /IM "${APP_EXECUTABLE_FILENAME}"'
  Pop $0
  Sleep 1500
  ; une deuxième fois, au cas où une fenêtre se serait relancée
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /T /IM "${APP_EXECUTABLE_FILENAME}"'
  Pop $0
  Sleep 500
  ClearErrors
!macroend

; 2) Raccourcis : une erreur (Bureau synchronisé par OneDrive, antivirus…) ne doit rien bloquer.
;    - l'ancien raccourci personnel (Bureau de l'utilisateur, souvent dans OneDrive) fait doublon avec celui
;      du Bureau commun : on le retire (sans erreur s'il est verrouillé) ;
;    - si le raccourci du Bureau commun manque, on le recrée ;
;    - toutes les erreurs sont effacées.
!macro customInstall
  SetShellVarContext current
  ${if} ${FileExists} "$DESKTOP\${SHORTCUT_NAME}.lnk"
    Delete "$DESKTOP\${SHORTCUT_NAME}.lnk"
  ${endIf}
  ClearErrors
  SetShellVarContext all
  ${ifNot} ${FileExists} "$DESKTOP\${SHORTCUT_NAME}.lnk"
    CreateShortCut "$DESKTOP\${SHORTCUT_NAME}.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" 0
  ${endIf}
  ClearErrors
!macroend
