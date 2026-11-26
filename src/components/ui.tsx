import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { colors } from '@/theme/colors';
import { fonts } from '@/theme/fonts';
export const page={flex:1,backgroundColor:colors.bg};
export function Label({children,size=16,color=colors.text,bold=false,style,onPress,accessibilityLabel}:any){return <Text onPress={onPress} accessibilityRole={onPress?'button':undefined} accessibilityLabel={accessibilityLabel} style={[{color,fontSize:size,fontFamily:bold?fonts.bold:fonts.regular},style]}>{children}</Text>}
export function Button({title,onPress,tint=colors.pink,secondary=false}:any){return <Pressable onPress={onPress} style={{backgroundColor:secondary?colors.card2:tint,borderColor:colors.border,borderWidth:1,borderRadius:18,padding:14,alignItems:'center'}}><Label bold>{title}</Label></Pressable>}
export function Field({value,onChangeText,placeholder,multiline=false,keyboardType='default'}:any){return <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.muted} multiline={multiline} keyboardType={keyboardType} style={{color:colors.text,fontFamily:fonts.regular,backgroundColor:colors.card,borderColor:colors.border,borderWidth:1,borderRadius:16,padding:14,minHeight:50,textAlignVertical:multiline?'top':'center'}}/>}
export function Card({children,style}:any){return <View style={[{backgroundColor:colors.card,borderColor:colors.border,borderWidth:1,borderRadius:22,padding:16,gap:10},style]}>{children}</View>}
