function escapeText(text){
  return text.replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[char]);
}
const superscriptGlyphs=Object.fromEntries(
  [...'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵐⁿᵗᵘᵛˣʸʳ'].map((char,index)=>[char,[...'0123456789+−=()mntuvxyr'][index]])
);
function plainMath(text){
  return escapeText(text).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵐⁿᵗᵘᵛˣʸʳ]+/gu,run=>
    '<sup>'+[...run].map(char=>superscriptGlyphs[char]).join('')+'</sup>');
}
function mathExpression(expression){
  const markup=[];
  function atom(html){
    return '\uE000'+(markup.push(html)-1)+'\uE001';
  }
  function render(fragment){
    return plainMath(fragment).replace(/\uE000(\d+)\uE001/g,(_,index)=>markup[index]);
  }
  // Reduce innermost groups first, so a denominator can itself contain a fraction.
  const groups=/\[\[((?:(?!\[\[|\]\]|[()]).)*?)\|((?:(?!\[\[|\]\]|[()]).)*?)\]\]|\^?\([^()\[\]]*\)/gu;
  const word=String.raw`[\p{Script=Latin}\p{N}θπ∞′’₊₋₌ₐₑᵢⱼₖₙₘₚₛₜₓ⁺⁻⁼⁽⁾\uE000\uE001]+`;
  const placeholder=String.raw`\uE000\d+\uE001`;
  const log=String.raw`(?:ln|log)\s+`;
  const term=String.raw`(?:${log})?(?:√\s*)?(?:\|[^|/]+\||‖[^‖/]+‖|${word})(?:\.\d+(?:${word})?)?(?:º|°|%)?(?:\^${word})?`;
  const product=String.raw`${term}(?:\s*[·×]\s*${term})*`;
  const division=new RegExp(String.raw`(${product})\s*[/÷]\s*([+−-]?${term})`,'gu');
  function fractions(fragment){
    fragment=fragment.replace(/\^([+−-]?(?:\d+(?:\.\d+)?|[A-Za-zθ]))/gu,(_,power)=>atom('<sup>'+plainMath(power)+'</sup>'));
    let before;
    do{
      before=fragment;
      fragment=fragment.replace(division,(_,top,bottom)=>
        atom('<span class="fraction"><span>'+render(top)+'</span><span>'+render(bottom)+'</span></span>'));
    }while(before!==fragment);
    return fragment;
  }
  let previous;
  do{
    previous=expression;
    expression=expression.replace(groups,(group,top,bottom)=>{
      if(top!==undefined){
        return atom('<span class="fraction"><span>'+render(fractions(top))+'</span><span>'+render(fractions(bottom))+'</span></span>');
      }
      const powered=group.startsWith('^');
      const contents=render(fractions(group.slice(powered?2:1,-1)));
      return atom(powered?'<sup>'+contents+'</sup>':'('+contents+')');
    });
  }while(previous!==expression);
  expression=expression.replace(new RegExp(String.raw`\{\{([^;{}]+);(${placeholder})\}\}`,'gu'),
    (_,lower,upper)=>atom('<span class="math-limits"><span>'+render(upper)+'</span><span>'+render(lower)+'</span></span>'));
  return render(fractions(expression));
}

