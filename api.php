<?php
require __DIR__.'/deck.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
ini_set('display_errors','0');
function fail($message){exit(json_encode(['error'=>$message]));}
set_exception_handler(fn($e)=>fail('No se pudo actualizar la sala. Reintenta.'));
if(!str_starts_with($_SERVER['CONTENT_TYPE']??'', 'application/json')) fail('Formato incorrecto');
$d=json_decode(file_get_contents('php://input'),true);
$action=$d['action']??'';
$new=$action==='create';
$code=$new?strtoupper(bin2hex(random_bytes(5))):($d['code']??'');
if(!preg_match('/^[A-F0-9]{10}$/D',$code)) fail('Revisa el código de invitación.');
$token=$_COOKIE['entre_id']??'';
if(!preg_match('/^[a-f0-9]{64}$/D',$token)){
    $token=bin2hex(random_bytes(32));
    setcookie('entre_id',$token,['expires'=>time()+86400*30,'httponly'=>true,'samesite'=>'Lax','secure'=>!empty($_SERVER['HTTPS'])]);
}
$key=hash('sha256',$token);
$now=time();
if($dsn=getenv('ENTRE_DSN')){
    $db=new PDO($dsn,getenv('ENTRE_USER'),getenv('ENTRE_PASSWORD'));
    if($new) $db->exec('CREATE TABLE IF NOT EXISTS entre_rooms (code CHAR(10) PRIMARY KEY, body MEDIUMTEXT NOT NULL, active INT NOT NULL) ENGINE=InnoDB');
    $db->beginTransaction();
    $stmt=$db->prepare('SELECT body FROM entre_rooms WHERE code=? FOR UPDATE');
    $stmt->execute([$code]);
    $raw=$stmt->fetchColumn();
}else{
    $dir=sys_get_temp_dir().'/entre-'.sha1(__DIR__);
    if(!is_dir($dir)) mkdir($dir,0700,true);
    $file="$dir/$code";
    if(!$new&&!is_file($file)) fail('Sala no encontrada.');
    $fp=fopen($file,$new?'x+':'r+');
    if(!$fp||!flock($fp,LOCK_EX)) fail('Sala no disponible.');
    $raw=stream_get_contents($fp);
}
$r=json_decode($raw?:'null',true);
if($new){
    if($r) fail('Vuelve a crear la sala.');
    $r=['code'=>$code,'id'=>0,'level'=>1,'mode'=>'Progresivo','filter'=>'Todo','names'=>[],'keys'=>[],'seen'=>[],'used'=>[],'count'=>0,'matches'=>0,'ended'=>false];
}elseif(!$r||max($r['seen'])<$now-86400) fail('La sala ha caducado.');
$me=array_search($key,$r['keys'],true);
if($me===false){
    if(!$new&&($action!=='join'||count($r['names'])>=2||$r['ended'])) fail('Sala privada, llena o cerrada.');
    $name=trim($d['name']??'');
    if(!$name||strlen($name)>96||in_array($name,$r['names'],true)) fail('Elige otro nombre.');
    $me=count($r['names']);
    $r['names'][]=$name;
    $r['keys'][]=$key;
}
$r['seen'][$me]=$now;
$other=1-$me;
$valid=!$r['ended']&&count($r['names'])===2&&($d['id']??-1)===$r['id'];
if($action==='end'){
    $r['ended']=true;
    $r['answers']=[null,null];
}
if($new||($valid&&$action==='draw')){
    $mode=$d['mode']??$r['mode'];
    if(in_array($mode,['Progresivo','Libre'],true)) $r['mode']=$mode;
    $level=max(1,min(5,(int)($d['level']??$r['level'])));
    if($r['mode']==='Progresivo') $level=min(5,1+intdiv($r['count'],5));
    $filter=$d['filter']??$r['filter'];
    if(!in_array($filter,['Todo','Adivina','Rápida',0,1,2,3,4,5],true)) fail('Modalidad incorrecta');
    $r['filter']=$filter;
    $r['level']=$level;
    $custom=trim($d['custom']??'');
    if(strlen($custom)>1000) fail('Pregunta demasiado larga');
    if($custom!==''){
        $card=['kind'=>6,'q'=>$custom,'options'=>[],'dare'=>null];
    }else{
        $pool=array_filter(deck($level),fn($c)=>match($filter){
            'Todo'=>true,'Adivina'=>in_array($c['kind'],[0,1,2]),'Rápida'=>in_array($c['kind'],[1,2,3]),default=>$c['kind']===$filter
        });
        $left=array_diff_key($pool,$r['used']);
        if(!$left){
            $r['used']=array_diff_key($r['used'],$pool);
            $left=$pool;
        }
        $varied=array_filter($left,fn($c)=>$c['kind']!==($r['card']['kind']??-1));
        $pick=$new&&$level===1&&$filter==='Todo'?'1-0-0':array_rand($varied?:$left);
        $r['used'][$pick]=true;
        $card=$pool[$pick];
    }
    $r['id']++;
    $card['target']=$custom===''&&($filter==='Adivina'||($filter==='Todo'&&$r['id']%4===0&&$card['kind']<3))?$r['count']%2:null;
    $r['card']=$card;
    $r['answers']=$r['reactions']=[null,null];
    $r['typing']=[0,0];
    $r['match']=false;
}elseif($valid){
    if($action==='typing') $r['typing'][$me]=$now;
    if($action==='answer'&&$r['answers'][$me]===null){
        $value=trim($d['value']??'');
        if($value===''||strlen($value)>2000) fail('Revisa tu respuesta');
        $r['answers'][$me]=$value;
        if($r['answers'][$other]!==null){
            $r['count']++;
            $r['match']=strcasecmp($value,$r['answers'][$other])===0;
            if($r['match']) $r['matches']++;
        }
    }
    if($action==='react'&&!in_array(null,$r['answers'],true)&&in_array($d['value'],['❤️','😂','😳','🔥','👀'],true)) $r['reactions'][$me]=$d['value'];
}
$body=json_encode($r,JSON_THROW_ON_ERROR);
if(isset($db)){
    $db->prepare($new?'INSERT INTO entre_rooms (body,active,code) VALUES (?,?,?)':'UPDATE entre_rooms SET body=?,active=? WHERE code=?')->execute([$body,$now,$code]);
    $db->commit();
}else{
    rewind($fp);
    fwrite($fp,$body);
    ftruncate($fp,ftell($fp));
    fclose($fp);
}
$r['me']=$me;
$r['online']=($r['seen'][$other]??0)>$now-12;
$r['typing']=$r['typing'][$other]>$now-4;
$r['sent']=array_map(fn($a)=>$a!==null,$r['answers']);
if(in_array(false,$r['sent'],true)) unset($r['answers']);
unset($r['keys'],$r['used'],$r['seen']);
echo json_encode($r);
