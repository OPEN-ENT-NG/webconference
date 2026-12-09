# À propos de l'application Web conference
    
* Licence : [AGPL v3](http://www.gnu.org/licenses/agpl.txt) - Copyright CGI, Région Nouvelle Aquitaine, Edifice
* Financeur(s) : CGI, Nouvelle Aquitaine, Edifice
* Développeur(s) : CGI, Edifice
* Description : L’application Web-conférence permet de créer et de partager des salles de web-conférences aux utilisateurs de la plateforme. La liste de vos salles créées est affichée et vous pouvez les gérer directement depuis cet écran.
       
## Configuration
<pre>
{
  "config": {
    ...
    "allow-public-link": ${allowPublicLink},
    ...
    "zimbra-max-recipients": ${zimbraMaxRecipients},
    "bigbluebutton": {
        "host": "${webConferenceBBBHost}",
        "api_endpoint": "${webConferenceBBBAPIEndpoint}",
        "secret": "${webConferenceBBBSecret}"
    },
    "share": {
        "overrideDefaultActions": "${webConferenceDefaultShare}"
    }
  }
}
</pre>

Dans votre springboard, vous devez inclure des variables d'environnement :

<pre>
allowPublicLink = ${String}
zimbraMaxRecipients = Integer
webConferenceBBBHost = ${String}
webConferenceBBBAPIEndpoint = ${String}
webConferenceBBBSecret = ${String}
webConferenceDefaultShare = Array(String)
</pre>

Dans votre configuration nginx du springboard, vous devez spécifier la politique de referer
afin de pouvoir renvoyer correctement le path pour l'ouverture de salle.

<pre>
location /webconference {
proxy_pass http://vertx:8090;
add_header Referrer-Policy "origin-when-cross-origin";
}
</pre>

Par défault, cette valeur est initialisée à "strict-origin"

## Lien invité (lien public)

Le lien invité permet de rejoindre une séance sans compte ENT. Deux conditions sont nécessaires pour en créer un :

* la plateforme l'autorise : `allow-public-link` vaut `true` ;
* l'utilisateur a le droit applicatif `webconference.guest-link`, à attribuer aux rôles voulus depuis la console d'administration.

Sans ce droit, un gestionnaire de salle ne peut ni activer ni régénérer le lien invité ; un lien déjà actif reste en place et visible.