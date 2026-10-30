import {useEffect,useRef,type ReactNode} from 'react';
import {Animated,StyleSheet,View,type ViewProps} from 'react-native';
import {useMotionPreference} from '../hooks/useMotionPreference';
import {colors} from '../styles/theme';
// On web an absolutely positioned layer paints above static siblings, so content gets its own layer.
const s=StyleSheet.create({content:{zIndex:1,alignItems:'center',justifyContent:'center'}});
export function SelectionSurface({selected,children,style,...props}:ViewProps&{selected:boolean;children:ReactNode}){
 const opacity=useRef(new Animated.Value(selected?1:0)).current,reduced=useMotionPreference();
 useEffect(()=>{opacity.stopAnimation();if(reduced){opacity.setValue(selected?1:0);return;}const animation=Animated.timing(opacity,{toValue:selected?1:0,duration:180,useNativeDriver:true});animation.start();return()=>animation.stop();},[opacity,selected,reduced]);
 return <View {...props} style={style}><Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{borderRadius:18,backgroundColor:colors.primarySoft,opacity}]}/><View style={s.content}>{children}</View></View>;
}
